import { Injectable } from '@angular/core';
import { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { OverdueCreditItem } from '../../credit/models/credit-request.type';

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
export class CreditsOverduePdfService {
    private readonly pdfBackgroundWidth = 10 * 28.3465;
    private readonly pdfBackgroundHeight = 16 * 28.3465;
    private readonly cordobaFormatter = new Intl.NumberFormat('es-NI', {
        style: 'currency',
        currency: 'NIO',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    private readonly dateFormatter = new Intl.DateTimeFormat('es-NI', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
    private pdfMakeInstancePromise: Promise<PdfMakeInstance> | null = null;
    private pdfBrandingAssetsPromise: Promise<PdfBrandingAssets> | null = null;

    async downloadReport(items: OverdueCreditItem[], branchName: string): Promise<void> {
        if (items.length === 0) {
            throw new Error('No hay datos para exportar');
        }

        const pdfMake = await this.getPdfMakeInstance();
        const brandingAssets = await this.getPdfBrandingAssets();
        const fileName = `monitor-mora-${branchName || 'general'}-${this.formatDate(new Date().toISOString())}.pdf`;
        pdfMake.createPdf(this.buildDocument(items, branchName, brandingAssets)).download(fileName);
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

    private buildDocument(items: OverdueCreditItem[], branchName: string, brandingAssets: PdfBrandingAssets): TDocumentDefinitions {
        const totalOverdue = items.reduce((sum, item) => sum + item.totalAmountDea, 0);
        const totalExpiredFees = items.reduce((sum, item) => sum + item.expiredFees, 0);

        const documentContent: Content[] = [
            {
                text: 'MONITOR DE MORA',
                style: 'mainTitle',
                alignment: 'center',
                margin: [0, 0, 0, 8],
            },
            {
                text: `Sucursal: ${branchName || 'Todas las sucursales'}`,
                style: 'subTitle',
                alignment: 'center',
                margin: [0, 0, 0, 4],
            },
            {
                text: `Fecha de exportación: ${this.dateFormatter.format(new Date())}`,
                style: 'infoText',
                alignment: 'center',
                margin: [0, 0, 0, 16],
            },
            this.buildItemsTable(items),
            {
                text: `Total de registros: ${items.length} | Total en mora acumulado: ${this.formatMoney(totalOverdue)} | Cuotas vencidas totales: ${totalExpiredFees}`,
                style: 'summaryText',
                alignment: 'center',
                margin: [0, 12, 0, 0],
            },
        ];

        return {
            info: {
                title: `Monitor de mora - ${branchName || 'General'}`,
            },
            pageSize: 'A4',
            pageOrientation: 'landscape',
            pageMargins: [36, 90, 36, 60],
            background: brandingAssets.background
                ? (_currentPage: number, pageSize: { width: number; height: number }) => ({
                    image: brandingAssets.background as string,
                    width: this.pdfBackgroundWidth,
                    height: this.pdfBackgroundHeight,
                    absolutePosition: {
                        x: pageSize.width - this.pdfBackgroundWidth,
                        y: (pageSize.height - this.pdfBackgroundHeight) / 2,
                    },
                })
                : undefined,
            header: () =>
                ({
                    margin: [36, 16, 36, 0],
                    columns: [
                        brandingAssets.logo
                            ? { image: brandingAssets.logo, width: 90, margin: [0, 0, 0, 0] }
                            : { text: '' },
                        {
                            width: '*',
                            text: '',
                        },
                        { width: 90, text: '' },
                    ],
                }) as Content,
            footer: (currentPage: number, pageCount: number, pageSize: { width: number; height: number }) =>
                ({
                    margin: [30, 0, 30, 12],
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
                                    text: 'Hospital Manolo Miranda, 150 metros al Oeste, 10 metros al norte. Contiguo a farmacia girasoles',
                                    style: 'footerText',
                                    noWrap: true,
                                },
                            ],
                        },
                        brandingAssets.footerSeparator
                            ? { image: brandingAssets.footerSeparator, width: 6, height: 38, margin: [8, -2, 8, 0] }
                            : { text: '|' },
                        {
                            width: '*',
                            text: `Página ${currentPage} de ${pageCount}`,
                            alignment: 'right',
                            style: 'footerPage',
                            margin: [0, 0, Math.max(pageSize.width - 595.28, 0), 0],
                        },
                    ],
                }) as Content,
            defaultStyle: {
                fontSize: 9,
                color: '#111111',
            },
            styles: {
                mainTitle: { fontSize: 14, bold: true, color: '#1a4d8c' },
                subTitle: { fontSize: 10.5, bold: true, color: '#333333' },
                infoText: { fontSize: 9, color: '#555555' },
                tableHeader: { fontSize: 8.5, bold: true, alignment: 'center', fillColor: '#1a4d8c', color: '#ffffff' },
                tableCell: { fontSize: 8.5, alignment: 'right' },
                tableCellLeft: { fontSize: 8.5, alignment: 'left' },
                tableCellCenter: { fontSize: 8.5, alignment: 'center' },
                summaryText: { fontSize: 9.5, bold: true, color: '#333333' },
                footerText: { fontSize: 8.3, color: '#7a7a7a' },
                footerPage: { fontSize: 8.5, color: '#7a7a7a' },
            },
            content: documentContent,
        };
    }

    private buildItemsTable(items: OverdueCreditItem[]): Content {
        const headers = ['Caso', 'Cliente', 'Identificación', 'Sucursal', 'Total en mora', 'Cuotas vencidas', 'Días mora'];
        const widths = ['10%', '20%', '16%', '14%', '16%', '12%', '12%'];

        const body: TableCell[][] = [
            headers.map((header) => ({ text: header, style: 'tableHeader' } as TableCell)),
            ...items.map((item) => [
                { text: item.caseCode, style: 'tableCellCenter' },
                { text: item.customerName, style: 'tableCellLeft' },
                { text: item.identificationNumber, style: 'tableCellCenter' },
                { text: item.branchName, style: 'tableCellLeft' },
                { text: this.formatMoney(item.totalAmountDea), style: 'tableCell' },
                { text: item.expiredFees.toString(), style: 'tableCellCenter' },
                { text: item.daysOverdue.toString(), style: 'tableCellCenter' },
            ]),
        ];

        return {
            table: {
                headerRows: 1,
                widths,
                body,
            },
            layout: this.buildPdfTableLayout(),
            margin: [0, 0, 0, 8],
        };
    }

    private buildPdfTableLayout() {
        return {
            hLineColor: () => '#bebebe',
            vLineColor: () => '#bebebe',
            hLineWidth: () => 0.5,
            vLineWidth: () => 0.5,
            paddingLeft: () => 5,
            paddingRight: () => 5,
            paddingTop: () => 4,
            paddingBottom: () => 4,
        };
    }

    private formatMoney(value: number | null | undefined): string {
        if (value === null || value === undefined || !Number.isFinite(value)) return 'C$0.00';
        return this.cordobaFormatter.format(value);
    }

    private formatDate(value: string): string {
        const date = this.parseUtcDate(value);
        if (isNaN(date.getTime())) return value;
        return this.dateFormatter.format(date);
    }

    private parseUtcDate(value: string): Date {
        const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
        return new Date(hasTimezone ? value : `${value}Z`);
    }
}
