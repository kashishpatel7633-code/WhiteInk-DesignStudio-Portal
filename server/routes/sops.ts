import { Router, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { db } from '../db.ts';
import { requireAuth, AuthenticatedRequest } from '../auth.ts';
import { ensureSopFolder, uploadFileToDrive, deleteDriveFile } from '../services/google/drive.ts';

const sopUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const sopsRouter = Router();

sopsRouter.use(requireAuth);

// POST /upload-pdf - Fast upload SOP PDF directly to Google Drive "SOPs" folder (with local fallback if Drive is disconnected)
sopsRouter.post('/upload-pdf', sopUpload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No PDF file uploaded.' });
    }

    const originalName = req.file.originalname || 'document.pdf';
    const isPdf =
      req.file.mimetype === 'application/pdf' ||
      originalName.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      return res.status(400).json({ message: 'Only PDF files are allowed.' });
    }

    // Try Google Drive "SOPs" folder first
    const folderRes = await ensureSopFolder();
    if (folderRes.success && folderRes.folderId) {
      const uploadRes = await uploadFileToDrive({
        folderId: folderRes.folderId,
        filename: originalName,
        mimeType: 'application/pdf',
        buffer: req.file.buffer,
      });

      if (uploadRes.success && uploadRes.fileId) {
        return res.status(200).json({
          fileUrl: `/api/google/files/${uploadRes.fileId}/view`,
          downloadUrl: `/api/google/files/${uploadRes.fileId}/download`,
          fileName: uploadRes.fileName || originalName,
          fileType: 'application/pdf',
          driveFileId: uploadRes.fileId,
          storage: 'google_drive',
        });
      }
    }

    // Local disk fallback if Google Drive is not connected yet
    const sopDir = path.join(process.cwd(), 'public', 'uploads', 'sops');
    if (!fs.existsSync(sopDir)) {
      fs.mkdirSync(sopDir, { recursive: true });
    }
    const safeName = `${Date.now()}-${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    fs.writeFileSync(path.join(sopDir, safeName), req.file.buffer);

    return res.status(200).json({
      fileUrl: `/uploads/sops/${safeName}`,
      downloadUrl: `/uploads/sops/${safeName}`,
      fileName: originalName,
      fileType: 'application/pdf',
      storage: 'local',
    });
  } catch (err: any) {
    return res.status(500).json({ message: err.message || 'Failed to upload PDF.' });
  }
});

// GET / - List all SOPs / Brand Books with optional category and search filters
sopsRouter.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const category = req.query.category as string | undefined;
    const search = req.query.search as string | undefined;
    const isClient = req.user?.role === 'CLIENT' || req.user?.role === 'CLIENT_ADMIN';

    let sops = db.getSOPs({ category, search });

    // If client, return their Brand Book documents and any Brand Book category documents
    if (isClient) {
      sops = sops.filter(
        (s) =>
          s.category.toLowerCase().includes('brand') ||
          s.createdById === req.user!.id ||
          (req.user?.clientId && (s as any).clientId === req.user.clientId)
      );
    }

    return res.status(200).json(sops);
  } catch (err: any) {
    return res.status(500).json({ message: err.message || 'Failed to fetch documents.' });
  }
});

// GET /:id - Single SOP or Brand Book detail
sopsRouter.get('/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const sop = db.getSOPById(req.params.id);
    if (!sop) {
      return res.status(404).json({ message: 'Document not found.' });
    }
    return res.status(200).json(sop);
  } catch (err: any) {
    return res.status(500).json({ message: err.message || 'Failed to fetch document.' });
  }
});

// POST / - Create SOP or Brand Book entry
sopsRouter.post('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      title,
      category,
      content,
      version,
      tags,
      fileUrl,
      fileName,
      fileType,
      logoUrl,
      brandColors,
      typography,
      clientId,
    } = req.body;

    if (!title || (!content?.trim() && !fileUrl)) {
      return res.status(400).json({ message: 'title and either content or a PDF file are required.' });
    }

    const isClient = req.user?.role === 'CLIENT' || req.user?.role === 'CLIENT_ADMIN';
    const effectiveCategory = category || (isClient ? 'Brand Book' : 'General SOP');
    const effectiveContent = content?.trim() || `PDF Document: ${fileName || title.trim()}`;

    const sop = db.createSOP({
      title: title.trim(),
      category: effectiveCategory,
      content: effectiveContent,
      version: version || '1.0',
      tags: tags || (isClient ? 'Brand Assets, Client Upload' : ''),
      fileUrl: fileUrl || null,
      fileName: fileName || null,
      fileType: fileType || null,
      logoUrl: logoUrl || null,
      brandColors: brandColors || null,
      typography: typography || null,
      clientId: clientId || req.user?.clientId || null,
      createdById: req.user!.id,
    } as any);

    return res.status(201).json({ message: 'Document created successfully.', sop });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to create document.' });
  }
});

// PUT /:id - Update SOP or Brand Book entry
sopsRouter.put('/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing = db.getSOPById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Document not found.' });
    }

    const isClient = req.user?.role === 'CLIENT' || req.user?.role === 'CLIENT_ADMIN';
    const isAdmin = req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'ADMIN';

    if (
      !isAdmin &&
      existing.createdById !== req.user!.id &&
      (!req.user?.clientId || (existing as any).clientId !== req.user.clientId)
    ) {
      return res.status(403).json({ message: 'Forbidden: You cannot edit this document.' });
    }

    const {
      title,
      category,
      content,
      version,
      tags,
      fileUrl,
      fileName,
      fileType,
      logoUrl,
      brandColors,
      typography,
    } = req.body;

    const sop = db.updateSOP(
      req.params.id,
      {
        ...(title !== undefined && { title }),
        ...(category !== undefined && { category }),
        ...(content !== undefined && { content }),
        ...(version !== undefined && { version }),
        ...(tags !== undefined && { tags }),
        ...(fileUrl !== undefined && { fileUrl }),
        ...(fileName !== undefined && { fileName }),
        ...(fileType !== undefined && { fileType }),
        ...(logoUrl !== undefined && { logoUrl }),
        ...(brandColors !== undefined && { brandColors }),
        ...(typography !== undefined && { typography }),
      } as any,
      req.user!.id
    );

    return res.status(200).json({ message: 'Document updated.', sop });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to update document.' });
  }
});

// DELETE /:id - Delete SOP or Brand Book entry (also removes linked PDF from Google Drive)
sopsRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing = db.getSOPById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Document not found.' });
    }

    const isClient = req.user?.role === 'CLIENT' || req.user?.role === 'CLIENT_ADMIN';
    const isAdmin = req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'ADMIN';

    if (
      !isAdmin &&
      existing.createdById !== req.user!.id &&
      (!req.user?.clientId || (existing as any).clientId !== req.user.clientId)
    ) {
      return res.status(403).json({ message: 'Forbidden: You cannot delete this document.' });
    }

    const fileUrl = (existing as any).fileUrl as string | undefined;
    if (fileUrl) {
      const driveMatch = fileUrl.match(/\/api\/google\/files\/([a-zA-Z0-9_-]+)/);
      if (driveMatch?.[1]) {
        await deleteDriveFile(driveMatch[1]).catch(() => {});
      }
    }

    const success = db.deleteSOP(req.params.id, req.user!.id);
    if (!success) {
      return res.status(404).json({ message: 'Document not found.' });
    }
    return res.status(200).json({ message: 'Document deleted.' });
  } catch (err: any) {
    return res.status(400).json({ message: err.message || 'Failed to delete document.' });
  }
});

