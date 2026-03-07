import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/database';
import { redisClient } from '../config/redis';
import { AuthRequest } from '../middleware/auth';

export const createStream = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, category } = req.body;
    const id = uuidv4();
    const streamKey = uuidv4().replace(/-/g, '');
    const result = await pool.query(
      `INSERT INTO streams (id, user_id, title, description, category, stream_key)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, description, category, stream_key, is_live, created_at`,
      [id, req.user?.id, title, description || '', category || 'general', streamKey]
    );
    res.status(201).json({ stream: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

export const startStream = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE streams SET is_live = true, started_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, req.user?.id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Stream not found or unauthorized' });
      return;
    }
    await redisClient.set(`viewers:${id}`, '0');
    res.json({ stream: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

export const stopStream = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const viewerCount = await redisClient.get(`viewers:${id}`);
    const result = await pool.query(
      `UPDATE streams SET is_live = false, ended_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, req.user?.id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Stream not found or unauthorized' });
      return;
    }
    // Save analytics
    await pool.query(
      `INSERT INTO stream_analytics (id, stream_id, peak_viewers, total_messages)
       VALUES ($1, $2, $3, 0)
       ON CONFLICT (stream_id) DO UPDATE SET peak_viewers = EXCLUDED.peak_viewers`,
      [uuidv4(), id, parseInt(viewerCount || '0')]
    );
    await redisClient.del(`viewers:${id}`);
    res.json({ stream: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

export const getLiveStreams = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await pool.query(
      `SELECT s.*, u.username, u.avatar_url
       FROM streams s
       JOIN users u ON s.user_id = u.id
       WHERE s.is_live = true
       ORDER BY s.started_at DESC`
    );
    const streamsWithViewers = await Promise.all(
      result.rows.map(async (stream) => {
        const viewers = await redisClient.get(`viewers:${stream.id}`);
        return { ...stream, viewer_count: parseInt(viewers || '0') };
      })
    );
    res.json({ streams: streamsWithViewers });
  } catch (error) {
    next(error);
  }
};

export const getStreamById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT s.*, u.username, u.avatar_url
       FROM streams s
       JOIN users u ON s.user_id = u.id
       WHERE s.id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Stream not found' });
      return;
    }
    const stream = result.rows[0];
    const viewers = await redisClient.get(`viewers:${id}`);
    res.json({ stream: { ...stream, viewer_count: parseInt(viewers || '0') } });
  } catch (error) {
    next(error);
  }
};
