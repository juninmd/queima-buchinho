// `web-push` >= 4 é ESM-only e o Jest (CJS via ts-jest) não consegue carregá-lo.
// Mapeado via moduleNameMapper em jest.config.js; nenhum teste envia push de verdade.
export const setVapidDetails = (): void => undefined;
export const sendNotification = async (): Promise<void> => undefined;
