import { Request, Response } from 'express';
import { FileStore } from '../services/fileStore.js';

export class FileController {
  public static async download(req: Request, res: Response) {
    const { token } = req.params;
    const file = FileStore.get(token);
    if (!file) return res.status(404).send('File không tồn tại hoặc đã hết hạn (link chỉ có hiệu lực 24 giờ)');

    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    return res.send(file.buffer);
  }
}
