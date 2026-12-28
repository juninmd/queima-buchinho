import axios from 'axios';
import { selectAll, selectOne } from 'css-select';
import type { Document, Element } from 'domhandler';
import { textContent } from 'domutils';
import { parse } from 'parse5';
import { adapter as treeAdapter } from 'parse5-htmlparser2-tree-adapter';
import { logger } from '../utils/logger';
import { ExternalServiceError, toError } from '../utils/errors';

export interface InstantButton {
    title: string;
    url: string;
    audioUrl?: string;
}

export class MyInstantsService {
    private readonly baseUrl = 'https://www.myinstants.com';

    /**
     * Searches for buttons on MyInstants and returns the top matches.
     */
    public async search(query: string): Promise<InstantButton[]> {
        try {
            const searchUrl = `${this.baseUrl}/search/?name=${encodeURIComponent(query)}`;
            const { data } = await axios.get(searchUrl);
            const page = parse(String(data), { treeAdapter }) as Document | Element;
            const buttons: InstantButton[] = [];

            for (const card of selectAll('.instants .instant', page) as Element[]) {
                const link = selectOne('.instant-link', card) as Element | null;
                const button = selectOne('button.small-button', card) as Element | null;
                const title = link ? textContent(link).trim() : '';
                const path = link?.attribs.href;
                // Extract partial path from playButton('path')
                const match = button?.attribs.onclick?.match(/playButton\('(.+)'\)/);

                if (title && path && match) {
                    buttons.push({
                        title,
                        url: `${this.baseUrl}${path}`,
                        audioUrl: `${this.baseUrl}${match[1]}`
                    });
                }
            }

            return buttons.slice(0, 5);
        } catch (e) {
            const err = toError(e);
            logger.error('Error searching MyInstants:', new ExternalServiceError('MyInstants', err.message));
            return [];
        }
    }

    /**
     * Gets the audio URL for a specific button title (best match).
     */
    public async getBestMatchAudio(query: string): Promise<InstantButton | null> {
        const results = await this.search(query);
        return results.length > 0 ? results[0] : null;
    }
}

export const myInstantsService = new MyInstantsService();
