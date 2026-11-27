import { Injectable } from '@angular/core';
import { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';

export interface PaymentAgreementPdfData {
    agreementCode: string;
    caseCode: string;
    customerName: string;
    branchName: string;
    totalAgreedAmount: number;
    totalInstallments: number;
    installmentAmount: number;
    paymentFrequency: string;
    startDate: Date;
    responsibleName: string;
}

type PdfMakeInstance = {
    vfs?: Record<string, string>;
    addVirtualFileSystem?: (vfs: Record<string, string>) => void;
    createPdf: (document: TDocumentDefinitions) => { download: (fileName?: string) => void };
};

type PdfBrandingAssets = {
    background: string | null;
    logo: string | null;
    webIcon: string | null;
    footerSeparator: string | null;
    locationIconSvg: string | null;
};

@Injectable({
    providedIn: 'root',
})
export class PaymentAgreementPdfService {
    private pdfMakeInstancePromise: Promise<PdfMakeInstance> | null = null;
    private pdfBrandingAssetsPromise: Promise<PdfBrandingAssets> | null = null;

    async downloadPaymentAgreement(data: PaymentAgreementPdfData): Promise<void> {
        const pdfMake = await this.getPdfMakeInstance();
        const brandingAssets = await this.getPdfBrandingAssets();
        pdfMake.createPdf(this.buildDocument(data, brandingAssets)).download(this.buildFileName(data));
    }

    private async getPdfMakeInstance(): Promise<PdfMakeInstance> {
        if (!this.pdfMakeInstancePromise) {
            this.pdfMakeInstancePromise = Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]).then(
                ([pdfMakeModule, fontsModule]) => {
                    const pdfMake = (pdfMakeModule.default ?? pdfMakeModule) as PdfMakeInstance;
                    const fonts = (fontsModule.default ?? fontsModule) as {
                        pdfMake?: { vfs?: Record<string, string> };
                        vfs?: Record<string, string>;
                        [key: string]: unknown;
                    };

                    const extractedVfs = fonts.pdfMake?.vfs ?? fonts.vfs ?? this.readRawVfsMap(fonts);
                    if (extractedVfs && Object.keys(extractedVfs).length > 0) {
                        pdfMake.vfs = extractedVfs;
                        pdfMake.addVirtualFileSystem?.(extractedVfs);
                    }

                    return pdfMake;
                }
            );
        }

        return this.pdfMakeInstancePromise;
    }

    private readRawVfsMap(value: Record<string, unknown>): Record<string, string> | null {
        const keys = Object.keys(value);
        if (keys.length === 0) {
            return null;
        }

        const looksLikeVfs = keys.some((key) => key.endsWith('.ttf') || key.endsWith('.otf') || key.endsWith('.woff'));
        if (!looksLikeVfs) {
            return null;
        }

        return value as Record<string, string>;
    }

    private async getPdfBrandingAssets(): Promise<PdfBrandingAssets> {
        if (!this.pdfBrandingAssetsPromise) {
            this.pdfBrandingAssetsPromise = Promise.all([
                this.readAssetAsDataUrl('assets/pdf/Background boro.png'),
                this.readAssetAsDataUrl('assets/pdf/logo-boro-negativo.png'),
                this.readAssetAsDataUrl('assets/pdf/web-icon.png'),
                this.readAssetAsDataUrl('assets/pdf/footer-separator.png'),
                this.readAssetAsText('assets/pdf/location-footer-icon.svg'),
            ]).then(([background, logo, webIcon, footerSeparator, locationIconSvg]) => ({
                background,
                logo,
                webIcon,
                footerSeparator,
                locationIconSvg,
            }));
        }

        return this.pdfBrandingAssetsPromise;
    }

    private async readAssetAsDataUrl(assetPath: string): Promise<string | null> {
        try {
            const assetUrl = new URL(assetPath, window.location.origin).toString();
            const response = await fetch(assetUrl, { cache: 'force-cache' });
            if (!response.ok) {
                return null;
            }

            const blob = await response.blob();
            return await this.blobToDataUrl(blob);
        } catch {
            return null;
        }
    }

    private blobToDataUrl(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error ?? new Error('No fue posible convertir el asset a data URL.'));
            reader.readAsDataURL(blob);
        });
    }

    private async readAssetAsText(assetPath: string): Promise<string | null> {
        try {
            const assetUrl = new URL(assetPath, window.location.origin).toString();
            const response = await fetch(assetUrl, { cache: 'force-cache' });
            if (!response.ok) {
                return null;
            }

            return await response.text();
        } catch {
            return null;
        }
    }

    private buildDocument(data: PaymentAgreementPdfData, brandingAssets: PdfBrandingAssets): TDocumentDefinitions {
        const startDate = this.formatDate(data.startDate);
        const generatedAt = this.formatDate(new Date(), true);

        const content: Content[] = [
            { text: 'ACUERDO DE PAGO', style: 'title', alignment: 'center', margin: [0, 0, 0, 12] },
            {
                columns: [
                    { text: `Código: ${data.agreementCode}`, style: 'meta' },
                    { text: `Caso: ${data.caseCode}`, style: 'meta', alignment: 'right' },
                ],
                margin: [0, 0, 0, 4],
            },
            {
                columns: [
                    { text: `Generado: ${generatedAt}`, style: 'meta' },
                    { text: `Sucursal: ${data.branchName}`, style: 'meta', alignment: 'right' },
                ],
                margin: [0, 0, 0, 14],
            },
            {
                table: {
                    widths: ['35%', '65%'],
                    body: [
                        ['Nombre del cliente', data.customerName],
                        ['Monto total acordado', this.formatMoney(data.totalAgreedAmount)],
                        ['Número de cuotas', String(data.totalInstallments)],
                        ['Monto por cuota', this.formatMoney(data.installmentAmount)],
                        ['Frecuencia de pago', data.paymentFrequency],
                        ['Fecha de inicio', startDate],
                    ],
                },
                layout: 'lightHorizontalLines',
            },
            { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 260, y2: 0, lineWidth: 1 }] },
            { text: 'Firma del responsable', style: 'section', margin: [0, 12, 0, 8] },
            { text: ' ', margin: [0, 16, 0, 0] },
        ];

        return {
            info: {
                title: `Acuerdo de pago ${data.agreementCode}`,
            },
            pageSize: 'A4',
            pageMargins: [36, 110, 36, 72],
            background: brandingAssets.background
                ? (_currentPage: number, pageSize: { width: number; height: number }) => ({
                    image: brandingAssets.background as string,
                    width: 10 * 28.3465,
                    height: 16 * 28.3465,
                    absolutePosition: {
                        x: pageSize.width - 10 * 28.3465,
                        y: (pageSize.height - 16 * 28.3465) / 2,
                    },
                })
                : undefined,
            header: () => ({
                margin: [36, 18, 36, 0],
                columns: [
                    brandingAssets.logo
                        ? { image: brandingAssets.logo, width: 110, margin: [0, 0, 0, 0] }
                        : { text: '' },
                    {
                        width: '*',
                        text: 'ACUERDO DE PAGO',
                        alignment: 'center',
                        style: 'headerTitle',
                        margin: [0, 34, 0, 0],
                    },
                    { width: 110, text: '' },
                ],
            }) as Content,
            footer: (currentPage: number, _pageCount: number, pageSize: { width: number; height: number }) => ({
                margin: [30, 0, 30, 16],
                columns: [
                    {
                        width: '24%',
                        columns: [
                            ...(brandingAssets.webIcon ? [{ image: brandingAssets.webIcon, width: 14, margin: [-5, 0, 6, 0] }] : []),
                            { text: 'www.boro.com.ni', style: 'footerText', margin: [0, 2, 0, 0] },
                        ],
                    },
                    brandingAssets.footerSeparator
                        ? { image: brandingAssets.footerSeparator, width: 6, height: 38, margin: [-8, -2, 8, 0] }
                        : { text: '|' },
                    {
                        width: '*',
                        columns: [
                            ...(brandingAssets.locationIconSvg ? [{ svg: brandingAssets.locationIconSvg, width: 13, height: 13, margin: [0, 1, 6, 0] }] : []),
                            {
                                width: '*',
                                text: 'Hospital Manolo Miranda, 150 metros al Oeste, 10 metros al norte.\nContiguo a farmacia girasoles',
                                style: 'footerText',
                            },
                        ],
                    },
                    brandingAssets.footerSeparator
                        ? { image: brandingAssets.footerSeparator, width: 6, height: 38, margin: [8, -2, 8, 0] }
                        : { text: '|' },
                    {
                        width: '16%',
                        text: `Página | ${currentPage}`,
                        alignment: 'right',
                        style: 'footerPage',
                        margin: [0, 0, Math.max(pageSize.width - 595.28, 0), 0],
                    },
                ],
            }) as Content,
            content,
            styles: {
                title: {
                    fontSize: 18,
                    bold: true,
                },
                meta: {
                    fontSize: 9,
                    color: '#4b5563',
                },
                section: {
                    fontSize: 11,
                    bold: true,
                },
                headerTitle: {
                    fontSize: 10.5,
                    bold: true,
                },
                footerText: {
                    fontSize: 8.3,
                    color: '#7a7a7a',
                },
                footerPage: {
                    fontSize: 8.5,
                    color: '#7a7a7a',
                },
            },
            defaultStyle: {
                fontSize: 10,
            },
        };
    }

    private buildFileName(data: PaymentAgreementPdfData): string {
        return this.toSafeFileName(`acuerdo-pago-${data.agreementCode}.pdf`);
    }

    private formatDate(date: Date, includeTime = false): string {
        return new Intl.DateTimeFormat('es-NI', {
            dateStyle: 'short',
            ...(includeTime ? { timeStyle: 'short' } : {}),
        }).format(date);
    }

    private formatMoney(value: number): string {
        return new Intl.NumberFormat('es-NI', {
            style: 'currency',
            currency: 'NIO',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(value);
    }

    private toSafeFileName(fileName: string): string {
        return fileName
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .replace(/[^a-zA-Z0-9._-]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
    }
}