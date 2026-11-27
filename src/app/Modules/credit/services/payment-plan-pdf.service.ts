import { Injectable } from '@angular/core';
import { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { CreditRequestItem, PaymentPlanDetail } from '../models/credit-request.type';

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
export class PaymentPlanPdfService {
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

    async downloadPaymentPlan(creditRequest: CreditRequestItem): Promise<void> {
        if (!creditRequest.paymentPlan) {
            throw new Error('El plan de pago no está disponible');
        }

        const pdfMake = await this.getPdfMakeInstance();
        const brandingAssets = await this.getPdfBrandingAssets();
        const reportFileName = this.toSafeFileName(`plan-pago-${creditRequest.caseCode}.pdf`, creditRequest);
        pdfMake.createPdf(this.buildPaymentPlanDocument(creditRequest, brandingAssets)).download(reportFileName);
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

    private buildPaymentPlanDocument(creditRequest: CreditRequestItem, brandingAssets: PdfBrandingAssets): TDocumentDefinitions {
        const paymentPlan = creditRequest.paymentPlan!;
        const customerData = creditRequest.customerData;
        const approvedAmount = creditRequest.approvedAmount ?? creditRequest.requestedAmount;

        // Calcular totales
        const totals = this.calculateTotals(paymentPlan.details);

        // Obtener frecuencia de pago
        const frequency = this.getFrequencyLabel(paymentPlan.frequency);

        // Formatear fechas
        const startDate = this.formatDate(paymentPlan.startDate);
        const endDate = this.formatDate(paymentPlan.closingDate);

        // Nombre del elaborador (usar empleado o valor por defecto)
        const preparedBy = creditRequest.employeeName?.split(' ')[0] || 'MANUEL ANTONIO';

        const documentContent: Content[] = [
            // Título principal
            { text: 'PLAN DE PAGO APROBADO', style: 'mainTitle', alignment: 'center', margin: [0, 0, 0, 12] },

            // Línea de código y sucursal
            {
                columns: [
                    { text: creditRequest.caseCode, style: 'caseCode' },
                    { text: this.getText(customerData?.branchName || 'CASA MATRIZ'), style: 'branchName', alignment: 'right' }
                ],
                margin: [0, 0, 0, 16]
            },

            // Información del cliente en formato grid
            {
                columns: [
                    {
                        width: '50%',
                        stack: [
                            { text: `Cliente: ${creditRequest.customerName}`, style: 'infoText' },
                            { text: `Cédula: ${this.getText(customerData?.identityCard)}`, style: 'infoText' },
                        ]
                    },
                    {
                        width: '50%',
                        stack: [
                            { text: `Código: ${customerData?.customerId || creditRequest.creditRequestId}`, style: 'infoText' },
                            { text: `No.: ${creditRequest.creditRequestId}`, style: 'infoText' },
                        ]
                    }
                ],
                margin: [0, 0, 0, 12]
            },

            // Datos del crédito en formato grid
            {
                columns: [
                    {
                        width: '33%',
                        stack: [
                            { text: `Monto aprobado: ${this.formatMoney(approvedAmount)}`, style: 'infoText' },
                            { text: `Tasa interés mensual: ${creditRequest.interestRate.toFixed(2)}%`, style: 'infoText' },
                        ]
                    },
                    {
                        width: '33%',
                        stack: [
                            { text: `Cant. cuotas: ${paymentPlan.details.length}`, style: 'infoText' },
                            { text: `Fecha inicial: ${startDate}`, style: 'infoText' },
                        ]
                    },
                    {
                        width: '34%',
                        stack: [
                            { text: `Frecuencia de pago: ${frequency}`, style: 'infoText' },
                            { text: `Fecha final: ${endDate}`, style: 'infoText' },
                        ]
                    }
                ],
                margin: [0, 0, 0, 16]
            },

            // Tabla de amortización
            this.buildAmortizationTable(paymentPlan.details, totals),

            // Totales finales
            this.buildTotalsRow(totals),

            // Firmas
            {
                columns: [
                    {
                        width: '50%',
                        stack: [
                            { text: '_________________________________', alignment: 'center', margin: [0, 20, 0, 4] },
                            { text: preparedBy, alignment: 'center', style: 'signatureName' },
                            { text: 'Elaborado por', alignment: 'center', style: 'signatureLabel' },
                        ]
                    },
                    {
                        width: '50%',
                        stack: [
                            { text: '_________________________________', alignment: 'center', margin: [0, 20, 0, 4] },
                            { text: creditRequest.customerName.split(' ')[0] || 'CLIENTE', alignment: 'center', style: 'signatureName' },
                            { text: 'Recibido por', alignment: 'center', style: 'signatureLabel' },
                        ]
                    }
                ],
                margin: [0, 30, 0, 0]
            },

            // Dirección de la empresa
            {
                text: 'Del Hospital Manolo Morales, 150 metros al Oeste, contigua a farmacia Girasol, Managua.',
                alignment: 'center',
                style: 'addressText',
                margin: [0, 40, 0, 4]
            },
            {
                text: 'www.boro.com.ni',
                alignment: 'center',
                style: 'websiteText'
            }
        ];

        return {
            info: {
                title: `Plan de pago ${creditRequest.caseCode}`,
            },
            pageSize: 'A4',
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
            footer: (currentPage: number, _pageCount: number, pageSize: { width: number; height: number }) =>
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
                                    text: 'Hospital Manolo Miranda, 150 metros al Oeste, 10 metros al norte.\nContiguo a farmacia girasoles',
                                    style: 'footerText',
                                },
                            ],
                        },
                        brandingAssets.footerSeparator
                            ? { image: brandingAssets.footerSeparator, width: 6, height: 38, margin: [8, -2, 8, 0] }
                            : { text: '|' },
                        {
                            width: '12%',
                            text: `Página ${currentPage}`,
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
                caseCode: { fontSize: 12, bold: true, color: '#1a4d8c' },
                branchName: { fontSize: 10, bold: true },
                infoText: { fontSize: 9.5, margin: [0, 2, 0, 2] },
                tableHeader: { fontSize: 9, bold: true, alignment: 'center', fillColor: '#f0f0f0' },
                tableCell: { fontSize: 9, alignment: 'right' },
                tableCellLeft: { fontSize: 9, alignment: 'left' },
                tableCellCenter: { fontSize: 9, alignment: 'center' },
                totalRow: { fontSize: 9.5, bold: true, alignment: 'right' },
                totalLabel: { fontSize: 9.5, bold: true, alignment: 'right' },
                signatureName: { fontSize: 9, bold: true },
                signatureLabel: { fontSize: 8.5, color: '#555555' },
                addressText: { fontSize: 8, color: '#555555' },
                websiteText: { fontSize: 8.5, color: '#1a4d8c', bold: true },
                footerText: { fontSize: 8.3, color: '#7a7a7a' },
                footerPage: { fontSize: 8.5, color: '#7a7a7a' },
            },
            content: documentContent,
        };
    }

    private buildAmortizationTable(details: PaymentPlanDetail[], totals: TotalsData): Content {
        const headers = ['#', 'Fecha', 'Principal', 'Intereses', 'Seguro', 'Otros', 'Capacitación', 'Gastos admin', 'Total'];
        const widths = ['5%', '11%', '11%', '11%', '9%', '8%', '10%', '11%', '14%'];

        const body: TableCell[][] = [
            headers.map((header) => ({ text: header, style: 'tableHeader', fillColor: '#f4f4f4' } as TableCell)),
            ...details.map((detail, index) => [
                { text: (index + 1).toString(), style: 'tableCellCenter' },
                { text: this.formatDateShort(detail.paymentDate), style: 'tableCellLeft' },
                { text: this.formatMoney(detail.mainAmount), style: 'tableCell' },
                { text: this.formatMoney(detail.interestAmount), style: 'tableCell' },
                { text: 'C$0.00', style: 'tableCell' },
                { text: 'C$0.00', style: 'tableCell' },
                { text: 'C$0.00', style: 'tableCell' },
                { text: 'C$0.00', style: 'tableCell' },
                { text: this.formatMoney(detail.mainAmount + detail.interestAmount), style: 'tableCell', bold: true },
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

    private buildTotalsRow(totals: TotalsData): Content {
        return {
            table: {
                widths: ['5%', '11%', '11%', '11%', '9%', '8%', '10%', '11%', '14%'],
                body: [
                    [
                        { text: '', style: 'totalRow', border: [false, true, false, false] },
                        { text: 'Total:', style: 'totalLabel', border: [false, true, false, false], alignment: 'right', colSpan: 2 },
                        {},
                        { text: this.formatMoney(totals.totalInterest), style: 'totalRow', border: [false, true, false, false] },
                        { text: this.formatMoney(0), style: 'totalRow', border: [false, true, false, false] },
                        { text: this.formatMoney(0), style: 'totalRow', border: [false, true, false, false] },
                        { text: this.formatMoney(0), style: 'totalRow', border: [false, true, false, false] },
                        { text: this.formatMoney(0), style: 'totalRow', border: [false, true, false, false] },
                        { text: this.formatMoney(totals.totalPayment), style: 'totalRow', bold: true, border: [false, true, false, false] },
                    ],
                    [
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: this.formatMoney(totals.totalPrincipal), style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                        { text: '', style: 'totalRow' },
                    ],
                ],
            },
            layout: {
                hLineWidth: (i: number) => (i === 1 ? 0.5 : 0),
                vLineWidth: () => 0,
                paddingLeft: () => 6,
                paddingRight: () => 6,
                paddingTop: () => 3,
                paddingBottom: () => 3,
            },
            margin: [0, 0, 0, 8],
        };
    }

    private calculateTotals(details: PaymentPlanDetail[]): TotalsData {
        let totalPrincipal = 0;
        let totalInterest = 0;
        let totalPayment = 0;

        details.forEach(detail => {
            totalPrincipal += detail.mainAmount;
            totalInterest += detail.interestAmount;
            totalPayment += detail.mainAmount + detail.interestAmount;
        });

        return {
            totalPrincipal,
            totalInterest,
            totalPayment,
        };
    }

    private getFrequencyLabel(frequency: string): string {
        const freq = frequency?.toLowerCase() || '';
        if (freq.includes('semanal')) return 'SEMANAL';
        if (freq.includes('quincenal')) return 'QUINCENAL';
        if (freq.includes('mensual')) return 'MENSUAL';
        return frequency?.toUpperCase() || 'SEMANAL';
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

    private getText(value: string | null | undefined): string {
        if (!value) return '-';
        return value;
    }

    private formatMoney(value: number | null | undefined): string {
        if (value === null || value === undefined || !Number.isFinite(value)) return 'C$0.00';
        return this.cordobaFormatter.format(value);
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

    private formatDateShort(value: string): string {
        const date = new Date(value);
        if (isNaN(date.getTime())) return value;
        return new Intl.DateTimeFormat('es-NI', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }).format(date);
    }

    private toSafeFileName(serverFileName: string, creditRequest: CreditRequestItem): string {
        const fallbackName = `plan-pago-${creditRequest.caseCode}.pdf`;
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

interface TotalsData {
    totalPrincipal: number;
    totalInterest: number;
    totalPayment: number;
}