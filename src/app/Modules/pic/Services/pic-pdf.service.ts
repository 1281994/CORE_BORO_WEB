import { Injectable } from '@angular/core';
import { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { PicCustomerItem, PicCustomerQualitativeEvaluation } from '../Models/pic.types';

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
export class PicPdfService {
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

  async downloadCustomerReport(customer: PicCustomerItem): Promise<void> {
    const pdfMake = await this.getPdfMakeInstance();
    const brandingAssets = await this.getPdfBrandingAssets();
    const reportFileName = this.toSafeFileName(`pic-cliente-${customer.fullName}.pdf`, customer);
    pdfMake.createPdf(this.buildCustomerPicDocument(customer, brandingAssets)).download(reportFileName);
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

  private buildCustomerPicDocument(customer: PicCustomerItem, brandingAssets: PdfBrandingAssets): TDocumentDefinitions {
    const generatedAt = new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date());

    const documentContent: Content[] = [
      this.buildDocumentMetadataSection(customer, generatedAt),
      this.buildFieldTableSection('I. DATOS GENERALES DEL CLIENTE', [
        ['Nombre completo', this.getText(customer.fullName)],
        [customer.documentType ?? 'Documento', this.getText(customer.identityCard)],
        ['Sucursal', this.getText(customer.branchName)],
        ['Área', this.getText(customer.areaName)],
        ['Estado civil', this.getText(customer.maritalStatus)],
        ['Profesión', this.getText(customer.profession)],
        ['Nacionalidad', this.getText(customer.nationality)],
        ['Dirección domiciliar', this.getText(customer.address)],
        ['Teléfono', customer.phoneNumbers.length > 0 ? customer.phoneNumbers.join(', ') : '-'],
        ['Tipo de persona', this.getText(customer.personType)],
        ['Estado', this.getStatusLabel(customer.status)],
      ]),
      this.buildFieldTableSection('II. INFORMACIÓN DEL NEGOCIO / ACTIVIDAD ECONÓMICA', [
        ['Nombre del negocio', this.getText(customer.commerceName)],
        ['Categoría', this.getText(customer.commerceCategory)],
        ['Tipo / actividad', this.getText(customer.commerceType)],
        ['Formal / Informal', this.getText(customer.commerceBusinessType)],
        ['Detalle adicional', this.getText(customer.businessType)],
        ['Horario', this.getText(customer.operatingTime)],
        [
          'Empleados',
          customer.employeesNumber !== null && customer.employeesNumber !== undefined
            ? String(customer.employeesNumber)
            : '-',
        ],
        ['Ubicación del negocio', this.getText(customer.commerceAddress)],
        ['Observación del negocio', this.getText(customer.commerceNote)],
        [
          'Coordenadas',
          customer.commerceLatitude !== null &&
            customer.commerceLongitude !== null &&
            !(customer.commerceLatitude === 0 && customer.commerceLongitude === 0)
            ? `${customer.commerceLatitude}, ${customer.commerceLongitude}`
            : '-',
        ],
      ]),
      this.buildGridTableSection(
        'III. REFERENCIAS PERSONALES',
        ['Nombre', 'Parentesco', 'Tiempo', 'Teléfono', 'Dirección'],
        customer.personalReferences.map((reference) => [
          this.getText(reference.fullname),
          this.getText(reference.kinship),
          this.getText(reference.timeFriendship),
          reference.phone.length > 0 ? reference.phone.join(', ') : '-',
          this.getText(reference.address),
        ]),
        ['24%', '16%', '14%', '18%', '28%']
      ),
      this.buildGridTableSection(
        'IV. ACTIVOS REGISTRADOS',
        ['Ítem', 'Marca', 'Modelo', 'Valor estimado', 'Precio compra', 'Condición', 'Estado'],
        customer.assets.map((asset) => [
          this.getText(asset.item),
          this.getText(asset.brand),
          this.getText(asset.model),
          this.formatCordobas(asset.estimatedValue),
          this.formatCordobas(asset.purchasePrice),
          this.getText(asset.itemConditions),
          this.getBooleanStatusLabel(asset.status),
        ]),
        ['16%', '12%', '12%', '14%', '14%', '18%', '14%']
      ),
      this.buildEvaluationSummarySection(customer),
      this.buildGridTableSection(
        'VI. EVALUACIONES DE ACTIVOS',
        ['Evaluación', 'Fecha', 'Activos', 'Pasivos', 'Observación', 'Detalle'],
        customer.assetEvaluations.map((evaluation) => [
          evaluation.evaluationNumber !== null ? `#${evaluation.evaluationNumber}` : '-',
          this.formatDate(evaluation.evaluationDate),
          this.formatCordobas(evaluation.totalAssets),
          this.formatCordobas(evaluation.totalLiabilities),
          this.getText(evaluation.observation),
          this.buildMultilineCell(
            evaluation.details.map(
              (detail, index) =>
                `${index + 1}. ${this.getText(detail.assetName)} | Compra: ${this.formatCordobas(detail.purchasePrice)} | Est.: ${this.formatCordobas(detail.estimatedValue)} | Debe: ${this.formatCordobas(detail.amountOwed)} | Neto: ${this.formatCordobas(detail.netAssetValue)}`
            )
          ),
        ]),
        ['10%', '12%', '12%', '12%', '20%', '34%']
      ),
      this.buildGridTableSection(
        'VII. EVALUACIONES CUALITATIVAS',
        ['Fecha', 'Peso total', 'Valoración', 'Análisis', 'Detalle por fuente'],
        this.buildQualitativeEvaluationPdfRows(customer),
        ['12%', '10%', '10%', '20%', '48%']
      ),
      this.buildGridTableSection(
        'VIII. EVALUACIONES CUANTITATIVAS',
        ['Fecha', 'Positivo', 'Negativo', 'Flujo neto', 'Cap. pago', 'Análisis', 'Detalle'],
        customer.quantitativeEvaluations.map((evaluation) => [
          this.formatDate(evaluation.evaluationDate),
          this.formatCordobas(evaluation.totalPositive),
          this.formatCordobas(evaluation.totalNegative),
          this.formatCordobas(evaluation.netFlow),
          this.formatCordobas(evaluation.paymentCapacity),
          this.getText(evaluation.appreciationAnalysis),
          this.buildMultilineCell(
            evaluation.details.map(
              (detail, index) =>
                `${index + 1}. ${this.getText(detail.macroCriterionName)} | Valor: ${detail.valueReceived !== null ? detail.valueReceived.toFixed(2) : '-'} | Tipo: ${this.getEvaluationFunctionLabel(detail.evaluationFunction)}`
            )
          ),
        ]),
        ['10%', '12%', '12%', '12%', '12%', '18%', '24%']
      ),
    ];

    return {
      info: {
        title: `PIC cliente ${customer.customerId}`,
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
              text: 'PERFIL INTEGRAL DEL CLIENTE (PIC) - DDR',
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
        headerTitle: { fontSize: 10.5, bold: true },
        metadataLabel: { fontSize: 10, bold: true },
        metadataValue: { fontSize: 10 },
        sectionTitle: { fontSize: 10.5, bold: true, margin: [0, 0, 0, 7] },
        tableHeader: { fontSize: 9.5, bold: true, alignment: 'center' },
        fieldLabelCell: { fontSize: 9.5, bold: true },
        tableCell: { fontSize: 9.2 },
        footerText: { fontSize: 8.3, color: '#7a7a7a' },
        footerPage: { fontSize: 8.5, color: '#7a7a7a' },
      },
      content: documentContent,
    };
  }

  private buildDocumentMetadataSection(customer: PicCustomerItem, generatedAt: string): Content {
    return {
      margin: [0, 0, 0, 14],
      table: {
        widths: [62, '*'],
        body: [
          [{ text: 'Código:', style: 'metadataLabel', border: [false, false, false, false] }, { text: `PIC-${customer.customerId}`, style: 'metadataValue', border: [false, false, false, false] }],
          [{ text: 'Versión:', style: 'metadataLabel', border: [false, false, false, false] }, { text: '2.0', style: 'metadataValue', border: [false, false, false, false] }],
          [{ text: 'Fecha:', style: 'metadataLabel', border: [false, false, false, false] }, { text: generatedAt, style: 'metadataValue', border: [false, false, false, false] }],
        ],
      },
    };
  }

  private buildFieldTableSection(title: string, rows: [string, string | Content][]): Content {
    const body: TableCell[][] = [
      [
        { text: 'Campo', style: 'tableHeader', fillColor: '#f4f4f4' } as TableCell,
        { text: 'Información', style: 'tableHeader', fillColor: '#f4f4f4' } as TableCell,
      ],
      ...rows.map(([label, value]) => [
        { text: label, style: 'fieldLabelCell', fillColor: '#fafafa' } as TableCell,
        (typeof value === 'string' ? { text: value, style: 'tableCell' } : value) as TableCell,
      ]),
    ];

    return {
      margin: [0, 0, 0, 14],
      stack: [
        { text: title, style: 'sectionTitle' },
        {
          table: {
            headerRows: 1,
            widths: ['30%', '70%'],
            body,
          },
          layout: this.buildPdfTableLayout(),
        },
      ],
    };
  }

  private buildGridTableSection(title: string, headers: string[], rows: Array<Array<string | Content>>, widths: Array<string | number>): Content {
    const body: TableCell[][] =
      rows.length > 0
        ? rows.map((row) => row.map((cell) => (typeof cell === 'string' ? ({ text: cell, style: 'tableCell' } as TableCell) : (cell as TableCell))))
        : [[
          { text: 'Sin registros', style: 'tableCell', colSpan: headers.length, alignment: 'center' } as TableCell,
          ...headers.slice(1).map(() => ({ text: '' } as TableCell)),
        ]];

    return {
      margin: [0, 0, 0, 14],
      stack: [
        { text: title, style: 'sectionTitle' },
        {
          table: {
            headerRows: 1,
            widths,
            body: [
              headers.map((header) => ({ text: header, style: 'tableHeader', fillColor: '#f4f4f4' } as TableCell)),
              ...body,
            ],
          },
          layout: this.buildPdfTableLayout(),
        },
      ],
    };
  }

  private buildEvaluationSummarySection(customer: PicCustomerItem): Content {
    const qualitativeAverage = this.average(
      customer.qualitativeEvaluations
        .map((evaluation) => evaluation.totalValuation)
        .filter((value): value is number => value !== null && Number.isFinite(value))
    );
    const quantitativeAverage = this.average(
      customer.quantitativeEvaluations
        .map((evaluation) => evaluation.paymentCapacity)
        .filter((value): value is number => value !== null && Number.isFinite(value))
    );

    return this.buildFieldTableSection('V. RESUMEN DE EVALUACIONES', [
      ['Evaluaciones cualitativas', String(customer.qualitativeEvaluations.length)],
      ['Promedio cualitativo (valoración)', qualitativeAverage !== null ? qualitativeAverage.toFixed(2) : '-'],
      ['Evaluaciones cuantitativas', String(customer.quantitativeEvaluations.length)],
      ['Promedio de capacidad de pago', quantitativeAverage !== null ? quantitativeAverage.toFixed(2) : '-'],
      ['Evaluaciones de activos', String(customer.assetEvaluations.length)],
    ]);
  }

  private buildMultilineCell(lines: string[]): Content {
    const filteredLines = lines.filter((line) => line.trim().length > 0);
    return {
      text: filteredLines.length > 0 ? filteredLines.join('\n') : '-',
      style: 'tableCell',
    };
  }

  private buildPdfTableLayout() {
    return {
      hLineColor: () => '#bebebe',
      vLineColor: () => '#bebebe',
      hLineWidth: () => 0.8,
      vLineWidth: () => 0.8,
      paddingLeft: () => 8,
      paddingRight: () => 8,
      paddingTop: () => 6,
      paddingBottom: () => 6,
    };
  }

  private average(values: number[]): number | null {
    if (values.length === 0) {
      return null;
    }

    const total = values.reduce((sum, current) => sum + current, 0);
    return total / values.length;
  }

  private getText(value: string | null): string {
    if (!value) {
      return '-';
    }

    return value;
  }

  private getQualitativeSourceLabel(tag: string | null): string {
    const normalized = tag?.trim() ?? '';
    if (!normalized) {
      return '-';
    }

    const labels: Record<string, string> = {
      APPLICANT: 'Solicitante',
      REFERENCE_1: 'Referencia personal 1',
      REFERENCE_2: 'Referencia personal 2',
    };

    return labels[normalized] ?? normalized;
  }

  private getEvaluationFunctionLabel(value: number | null): string {
    if (value === 1) {
      return 'Ingreso';
    }

    if (value === 2) {
      return 'Egreso';
    }

    return '-';
  }

  private formatCordobas(value: number | null): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }

    return this.cordobaFormatter.format(value);
  }

  private formatDate(value: string | null): string {
    if (!value) {
      return 'N/A';
    }

    const parsedDate = this.parseBackendDate(value);
    if (!parsedDate) {
      return value;
    }

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(parsedDate);
  }

  private getStatusLabel(status: PicCustomerItem['status']): string {
    if (status === null || status === undefined) {
      return '-';
    }

    if (typeof status === 'boolean') {
      return status ? 'Activo' : 'Inactivo';
    }

    return String(status);
  }

  private getBooleanStatusLabel(status: boolean | null): string {
    if (status === null || status === undefined) {
      return '-';
    }

    return status ? 'Activo' : 'Inactivo';
  }

  private parseBackendDate(value: string): Date | null {
    const normalizedValue = value.replace(/[\u202f\u00a0]/g, ' ').trim();

    const directDate = new Date(normalizedValue);
    if (Number.isFinite(directDate.getTime())) {
      return directDate;
    }

    const localizedMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(normalizedValue);
    if (!localizedMatch) {
      return null;
    }

    const day = Number(localizedMatch[1]);
    const month = Number(localizedMatch[2]);
    const year = Number(localizedMatch[3]);
    let hour = Number(localizedMatch[4]);
    const minutes = Number(localizedMatch[5]);
    const seconds = Number(localizedMatch[6] ?? '0');
    const meridiem = localizedMatch[7].toUpperCase();

    if (meridiem === 'PM' && hour < 12) {
      hour += 12;
    }

    if (meridiem === 'AM' && hour === 12) {
      hour = 0;
    }

    const localizedDate = new Date(year, month - 1, day, hour, minutes, seconds);
    if (!Number.isFinite(localizedDate.getTime())) {
      return null;
    }

    return localizedDate;
  }

  private toSafeFileName(serverFileName: string, customer: PicCustomerItem): string {
    const fallbackName = `pic-cliente-${customer.customerId}.pdf`;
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

  private buildQualitativeEvaluationPdfRows(customer: PicCustomerItem): Content[][] {
    const groups = this.getQualitativeEvaluationGroups(customer);
    if (groups.length === 0) {
      return [];
    }

    return groups.map((group) => [
      this.formatDate(group.evaluationDate),
      Number.isFinite(group.averageWeight) ? `${group.averageWeight.toFixed(2)}%` : '-',
      Number.isFinite(group.averageValuation) ? group.averageValuation.toFixed(2) : '-',
      this.getText(group.appreciationAnalysis),
      this.buildQualitativeGroupedDetailCell(group.evaluations),
    ]);
  }

  private getQualitativeEvaluationGroups(customer: PicCustomerItem): Array<{
    key: string;
    evaluationDate: string | null;
    evaluations: PicCustomerQualitativeEvaluation[];
    averageWeight: number;
    averageValuation: number;
    appreciationAnalysis: string | null;
  }> {
    const items = customer.qualitativeEvaluations ?? [];
    if (items.length === 0) {
      return [];
    }

    const byKey = new Map<string, PicCustomerQualitativeEvaluation[]>();
    for (const evaluation of items) {
      const key = evaluation.batchKey ?? `id-${evaluation.qualitativeEvaluationId}`;
      const list = byKey.get(key) ?? [];
      list.push(evaluation);
      byKey.set(key, list);
    }

    let groups = Array.from(byKey.entries()).map(([key, evaluations]) => {
      const sorted = [...evaluations].sort(
        (left, right) => this.getQualitativeSourceSortOrder(left) - this.getQualitativeSourceSortOrder(right),
      );
      const weights = sorted
        .map((evaluation) => Number(evaluation.totalWeight ?? Number.NaN))
        .filter((value) => Number.isFinite(value));
      const valuations = sorted
        .map((evaluation) => Number(evaluation.totalValuation ?? Number.NaN))
        .filter((value) => Number.isFinite(value));
      const appreciation =
        sorted.map((evaluation) => evaluation.appreciationAnalysis?.trim()).find((value) => value && value !== 'N/A') ??
        sorted[0]?.appreciationAnalysis ??
        null;

      return {
        key,
        evaluationDate: sorted[0]?.evaluationDate ?? null,
        evaluations: sorted,
        averageWeight: weights.length ? weights.reduce((sum, value) => sum + value, 0) / weights.length : 0,
        averageValuation: valuations.length
          ? valuations.reduce((sum, value) => sum + value, 0) / valuations.length
          : 0,
        appreciationAnalysis: appreciation,
      };
    });

    if (groups.length === items.length && items.length >= 2 && items.length <= 3) {
      const sorted = [...items].sort(
        (left, right) => this.getQualitativeSourceSortOrder(left) - this.getQualitativeSourceSortOrder(right),
      );
      const weights = sorted
        .map((evaluation) => Number(evaluation.totalWeight ?? Number.NaN))
        .filter((value) => Number.isFinite(value));
      const valuations = sorted
        .map((evaluation) => Number(evaluation.totalValuation ?? Number.NaN))
        .filter((value) => Number.isFinite(value));
      const appreciation =
        sorted.map((evaluation) => evaluation.appreciationAnalysis?.trim()).find((value) => value && value !== 'N/A') ??
        sorted[0]?.appreciationAnalysis ??
        null;

      groups = [
        {
          key: 'pic-batch',
          evaluationDate: sorted[0]?.evaluationDate ?? null,
          evaluations: sorted,
          averageWeight: weights.length ? weights.reduce((sum, value) => sum + value, 0) / weights.length : 0,
          averageValuation: valuations.length
            ? valuations.reduce((sum, value) => sum + value, 0) / valuations.length
            : 0,
          appreciationAnalysis: appreciation,
        },
      ];
    }

    return groups;
  }

  private getQualitativeSourceSortOrder(evaluation: PicCustomerQualitativeEvaluation): number {
    const label = (evaluation.sourcesAnalyses?.[0]?.sourceName ?? '').toLowerCase();
    if (label.includes('solicitante') || label.includes('applicant')) {
      return 0;
    }

    if (label.includes('referente 1') || label.includes('referencia 1') || label.includes('reference_1')) {
      return 1;
    }

    if (label.includes('referente 2') || label.includes('referencia 2') || label.includes('reference_2')) {
      return 2;
    }

    return 99;
  }

  private buildQualitativeGroupedDetailCell(evaluations: PicCustomerQualitativeEvaluation[]): Content {
    const lines: string[] = [];

    for (const evaluation of evaluations) {
      const sourceName = evaluation.sourcesAnalyses?.[0]?.sourceName ?? 'Fuente consultada';
      const weight =
        evaluation.totalWeight !== null && Number.isFinite(evaluation.totalWeight)
          ? `${evaluation.totalWeight.toFixed(2)}%`
          : '-';
      const valuation =
        evaluation.totalValuation !== null && Number.isFinite(evaluation.totalValuation)
          ? evaluation.totalValuation.toFixed(2)
          : '-';

      lines.push(`┌── ${sourceName} ──┐`);
      lines.push(`│ Porcentaje: ${weight} | Clasificación: ${valuation}`);
      lines.push(...this.buildQualitativeDetailLines(evaluation.sourcesAnalyses));
      lines.push(`└${'─'.repeat(Math.max(sourceName.length + 4, 12))}┘`);
      lines.push('');
    }

    return this.buildMultilineCell(lines);
  }

  private buildQualitativeDetailLines(
    sourcesAnalyses: PicCustomerQualitativeEvaluation['sourcesAnalyses'],
  ): string[] {
    if (!sourcesAnalyses || sourcesAnalyses.length === 0) {
      return [];
    }

    const lines: string[] = [];
    for (const source of sourcesAnalyses) {
      for (const macro of source.macroCriterions) {
        lines.push(`│   📌 ${macro.macroCriterionName}`);
        for (const detail of macro.details) {
          lines.push(`│      • ${detail.macroCriterionQuestion}`);
          lines.push(`│        Escala: ${detail.equivalenceScaleLegend}`);
        }
        lines.push('│');
      }
    }

    return lines;
  }

  private buildQualitativeDetailCell(sourcesAnalyses: PicCustomerQualitativeEvaluation['sourcesAnalyses']): Content {
    if (!sourcesAnalyses || sourcesAnalyses.length === 0) {
      return { text: '-', style: 'tableCell' };
    }

    return this.buildMultilineCell(this.buildQualitativeDetailLines(sourcesAnalyses));
  }
}
