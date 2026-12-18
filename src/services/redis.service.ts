import Redis from 'ioredis';
import { logger } from '../utils/logger';

class RedisService {
  private client: Redis | null = null;

  public isConnected(): boolean {
    return this.client !== null && this.client.status === 'ready';
  }

  public connect(): void {
    const url = process.env.REDIS_URL;
    if (!url) {
      logger.warn('⚠️ REDIS_URL não definida, cache desabilitado');
      return;
    }
    this.client = new Redis(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      enableOfflineQueue: false
    });
    this.client.on('error', (err) => logger.error('❌ Redis error:', err));
    this.client.on('connect', () => logger.info('✅ Redis conectado'));
  }

  public async get(key: string): Promise<string | null> {
    if (!this.client) return null;
    try {
      return await this.client.get(key);
    } catch (err) {
      logger.error('Redis GET error:', err);
      return null;
    }
  }

  public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.client) return;
    try {
      if (ttlSeconds) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      logger.error('Redis SET error:', err);
    }
  }

  /** SET NX atômico: true só para quem criou o lock; erro libera o job (comportamento anterior). */
  public async setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!this.client) return true;
    try {
      const result = await this.client.set(key, value, 'EX', ttlSeconds, 'NX');
      return result === 'OK';
    } catch (err) {
      logger.error('Redis SET NX error:', err);
      return true;
    }
  }

  public async del(key: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(key);
    } catch (err) {
      logger.error('Redis DEL error:', err);
    }
  }

  public async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
    }
  }
}

export const redisService = new RedisService();
