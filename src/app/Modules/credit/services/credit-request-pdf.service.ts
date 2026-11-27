import { Injectable } from '@angular/core';
import { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { CreditRequestItem, CustomerAsset, CustomerData } from '../models/credit-request.type';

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
export class CreditRequestPdfService {
    private readonly pdfBackgroundWidth = 10 * 28.3465;
    private readonly pdfBackgroundHeight = 16 * 28.3465;
    private readonly cordobaFormatter = new Intl.NumberFormat('es-NI', {
        style: 'currency',
        currency: 'NIO',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    private pdfMakeInstancePromise: Promise<PdfMakeInstance> | null = null;
    private pdfBrandingAssetsPromise: Promise<PdfBrandingAssets> | null = null;

    async downloadCreditRequest(creditRequest: CreditRequestItem): Promise<void> {
        const pdfMake = await this.getPdfMakeInstance();
        const brandingAssets = await this.getPdfBrandingAssets();
        const reportFileName = this.toSafeFileName(`solicitud-credito-${creditRequest.caseCode}.pdf`, creditRequest);
        pdfMake.createPdf(this.buildCreditRequestDocument(creditRequest, brandingAssets)).download(reportFileName);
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

    private buildCreditRequestDocument(creditRequest: CreditRequestItem, brandingAssets: PdfBrandingAssets): TDocumentDefinitions {
        const evaluationDate = this.formatDate(creditRequest.requestDate);
        const customerData = creditRequest.customerData;
        const customerAssets = creditRequest.customerAssets ?? [];

        // Calcular total de garantías
        const totalGarantias = customerAssets.reduce((sum, asset) => sum + (asset.purchasePrice || 0), 0);

        const documentContent: Content[] = [
            // Título principal
            { text: 'SOLICITUD DE CRÉDITO', style: 'mainTitle', alignment: 'center', margin: [0, 0, 0, 16] },

            // Línea de información superior
            {
                columns: [
                    { text: `Zona: ${this.getText(customerData?.branchName)}`, style: 'infoLine' },
                    { text: `Fecha evaluación: ${evaluationDate}`, style: 'infoLine', alignment: 'right' }
                ],
                margin: [0, 0, 0, 4]
            },
            {
                columns: [
                    { text: creditRequest.caseCode, style: 'caseCode' },
                    { text: this.getText(customerData?.branchName), style: 'branchName', alignment: 'right' }
                ],
                margin: [0, 0, 0, 16]
            },

            // I. Datos del cliente
            this.buildSectionTitle('I. Datos del cliente'),
            this.buildFieldTable([
                ['Nombre completo:', this.getText(creditRequest.customerName)],
                ['Celular Tigo:', this.getPrimaryPhone(customerData)],
                ['Celular Claro:', this.getSecondaryPhone(customerData)],
                ['Dir. Negocio:', this.getText(customerData?.address)],
                ['Dir. Domicilio:', this.getText(customerData?.address)],
                ['Estado civil:', this.getText(customerData?.maritalStatus)],
                ['Profesión:', this.getText(customerData?.profession)],
                ['Cédula identidad:', this.getText(customerData?.identityCard)],
                ['Nombre es conocido:', `DÑ: ${this.extractFirstName(creditRequest.customerName)}`],
            ]),

            // II. Datos de la solicitud
            this.buildSectionTitle('II. Datos de la solicitud'),
            this.buildFieldTable([
                ['Monto solicitado C$:', this.formatMoney(creditRequest.requestedAmount)],
                ['Cuota que puede pagar C$:', this.formatMoney(creditRequest.paymentFeeMax)],
                ['Destino del crédito:', this.getText(creditRequest.creditPurpose)],
                ['Plazo en meses:', this.formatNumber(creditRequest.deadline)],
                ['Tasa int. mensual:', `${creditRequest.interestRate.toFixed(2)}%`],
                ['Cant. cuotas:', this.formatNumber(creditRequest.quotaNumber)],
            ]),

            // III. Datos de capacidad de pago (simulados)
            this.buildSectionTitle('III. Datos de capacidad de pago en córdobas'),
            this.buildFieldTable([
                ['Ingresos semanales:', this.formatMoney(this.calculateWeeklyIncome(creditRequest))],
                ['Compras semanales:', this.formatMoney(this.calculateWeeklyPurchases(creditRequest))],
                ['Gastos familiares semanales:', this.formatMoney(this.calculateWeeklyExpenses(creditRequest))],
                ['Deudas con otras financieras:', this.formatMoney(0)],
                ['Otros ingresos adicionales:', this.formatMoney(0)],
                ['Resultado semanal:', this.formatMoney(this.calculateWeeklyResult(creditRequest))],
                ['Capacidad de pago 60%:', this.formatMoney(this.calculatePaymentCapacity(creditRequest))],
                ['Tiempo de experiencia en el negocio:', ''],
                ['Antigüedad en el hogar:', ''],
                ['Cantidad de personas que dependen:', '0'],
                ['Fecha de desembolso:', this.formatDate(this.calculateDisbursementDate(creditRequest.requestDate))],
            ]),

            // IV. Datos de la garantía
            this.buildSectionTitle('IV. Datos de la garantía'),
            this.buildAssetsTable(customerAssets),

            // Total de garantías
            {
                text: [`Total ${this.formatMoney(totalGarantias)}`],
                alignment: 'right',
                style: 'totalAmount',
                margin: [0, 8, 0, 0],
            },
        ];

        return {
            info: {
                title: `Solicitud de crédito ${creditRequest.caseCode}`,
            },
            pageSize: 'A4',
            pageMargins: [36, 110, 36, 72],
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
                    margin: [36, 18, 36, 0],
                    columns: [
                        brandingAssets.logo
                            ? { image: brandingAssets.logo, width: 110, margin: [0, 0, 0, 0] }
                            : { text: '' },
                        {
                            width: '*',
                            text: 'SOLICITUD DE CRÉDITO',
                            alignment: 'center',
                            style: 'headerTitle',
                            margin: [0, 34, 0, 0],
                        },
                        { width: 110, text: '' },
                    ],
                }) as Content,
            footer: (currentPage: number, _pageCount: number, pageSize: { width: number; height: number }) =>
                ({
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
            defaultStyle: {
                fontSize: 9.5,
                color: '#111111',
            },
            styles: {
                mainTitle: { fontSize: 14, bold: true, color: '#1a4d8c' },
                headerTitle: { fontSize: 10.5, bold: true },
                infoLine: { fontSize: 9, color: '#555555' },
                caseCode: { fontSize: 12, bold: true, color: '#1a4d8c' },
                branchName: { fontSize: 10, bold: true },
                sectionTitle: { fontSize: 11, bold: true, margin: [0, 8, 0, 6], color: '#1a4d8c' },
                fieldLabel: { fontSize: 9.5, bold: true},
                fieldValue: { fontSize: 9.5 },
                tableHeader: { fontSize: 9, bold: true, alignment: 'center', fillColor: '#f0f0f0' },
                tableCell: { fontSize: 9 },
                totalAmount: { fontSize: 11, bold: true, color: '#1a4d8c' },
                footerText: { fontSize: 8.3, color: '#7a7a7a' },
                footerPage: { fontSize: 8.5, color: '#7a7a7a' },
            },
            content: documentContent,
        };
    }

    private buildSectionTitle(title: string): Content {
        return {
            text: title,
            style: 'sectionTitle',
            margin: [0, 12, 0, 6],
        };
    }

    private buildFieldTable(rows: [string, string][]): Content {
        const body: TableCell[][] = rows.map(([label, value]) => [
            { text: label, style: 'fieldLabel', border: [false, false, false, false] } as TableCell,
            { text: value, style: 'fieldValue', border: [false, false, false, false] } as TableCell,
        ]);

        return {
            table: {
                widths: ['35%', '65%'],
                body,
            },
            layout: {
                hLineWidth: () => 0,
                vLineWidth: () => 0,
                paddingLeft: () => 4,
                paddingRight: () => 4,
                paddingTop: () => 3,
                paddingBottom: () => 3,
            },
            margin: [0, 0, 0, 8],
        };
    }

    private buildAssetsTable(assets: CustomerAsset[]): Content {
        if (!assets.length) {
            return { text: 'No se registraron garantías', style: 'tableCell', margin: [0, 4, 0, 4] };
        }

        const headers = ['Artículo', 'Modelo', 'Serie', 'Color', 'Estado', 'Descripción', 'Valor C$'];
        const widths = ['12%', '10%', '10%', '10%', '12%', '*', '12%'];

        const body: TableCell[][] = [
            headers.map((header) => ({ text: header, style: 'tableHeader', fillColor: '#f4f4f4' } as TableCell)),
            ...assets.map((asset) => [
                { text: this.getText(asset.item), style: 'tableCell' } as TableCell,
                { text: this.getText(asset.model), style: 'tableCell' } as TableCell,
                { text: this.getText(asset.serialNumber), style: 'tableCell' } as TableCell,
                { text: this.getText(asset.color), style: 'tableCell' } as TableCell,
                { text: this.getText(asset.itemConditions), style: 'tableCell' } as TableCell,
                { text: this.truncateText(this.getText(asset.observation), 50), style: 'tableCell' } as TableCell,
                { text: this.formatMoney(asset.purchasePrice), style: 'tableCell', alignment: 'right' } as TableCell,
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
            paddingLeft: () => 6,
            paddingRight: () => 6,
            paddingTop: () => 5,
            paddingBottom: () => 5,
        };
    }

    // Métodos auxiliares para cálculos simulados (ajustar según necesidad real)
    private calculateWeeklyIncome(creditRequest: CreditRequestItem): number {
        return 0;
    }

    private calculateWeeklyPurchases(creditRequest: CreditRequestItem): number {
        return 0;
    }

    private calculateWeeklyExpenses(creditRequest: CreditRequestItem): number {
        return 0;
    }

    private calculateWeeklyResult(creditRequest: CreditRequestItem): number {
        return this.calculateWeeklyIncome(creditRequest)
            - this.calculateWeeklyPurchases(creditRequest)
            - this.calculateWeeklyExpenses(creditRequest);
    }

    private calculatePaymentCapacity(creditRequest: CreditRequestItem): number {
        return this.calculateWeeklyResult(creditRequest) * 0.6;
    }

    private calculateDisbursementDate(requestDate: string): string {
        const date = new Date(requestDate);
        date.setDate(date.getDate() + 1);
        return date.toISOString();
    }

    private getPrimaryPhone(customerData: CustomerData | null): string {
        if (!customerData?.phoneNumbers?.length) return '-';
        return customerData.phoneNumbers[0] || '-';
    }

    private getSecondaryPhone(customerData: CustomerData | null): string {
        if (!customerData?.phoneNumbers?.length || customerData.phoneNumbers.length < 2) return '-';
        return customerData.phoneNumbers[1] || '-';
    }

    private extractFirstName(fullName: string): string {
        if (!fullName) return '';
        const parts = fullName.split(' ');
        return parts[0];
    }

    private getText(value: string | null | undefined): string {
        if (!value) return '-';
        return value;
    }

    private formatMoney(value: number | null | undefined): string {
        if (value === null || value === undefined || !Number.isFinite(value)) return '-';
        return this.cordobaFormatter.format(value);
    }

    private formatNumber(value: number | null | undefined): string {
        if (value === null || value === undefined) return '-';
        return value.toString();
    }

    private formatDate(value: string | null): string {
        if (!value) return '-';
        const parsedDate = new Date(value);
        if (isNaN(parsedDate.getTime())) return value;
        return new Intl.DateTimeFormat('es-NI', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }).format(parsedDate);
    }

    private truncateText(text: string, maxLength: number): string {
        if (!text || text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    private toSafeFileName(serverFileName: string, creditRequest: CreditRequestItem): string {
        const fallbackName = `solicitud-credito-${creditRequest.caseCode}.pdf`;
        const candidate = serverFileName.trim();
        if (!candidate) {
            return fallbackName;
        }

        const sanitized = candidate
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
        if (!sanitized) {
            return fallbackName;
        }

        return sanitized.toLowerCase().endsWith('.pdf') ? sanitized : `${sanitized}.pdf`;
    }
}