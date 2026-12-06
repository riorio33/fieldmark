// The product name shown in the header and page titles. Set APP_NAME on the server to rebrand.
export const appName: string =
    document.querySelector<HTMLMetaElement>('meta[name="app-name"]')?.content ||
    'Fieldmark';
