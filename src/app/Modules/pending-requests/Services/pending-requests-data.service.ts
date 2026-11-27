import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PendingRequestCustomersResponse } from '../Models/pending-requests.types';
import { EvaluationQuestionResponseItem } from '../Models/pending-requests.types';
import { EvaluationQuestionsByVariableResponse } from '../Models/pending-requests.types';
import { PendingRequestsCreateCustomerApi } from './create-customer.api';
import { PendingRequestsGetCustomersFromEboroApi } from './get-customers-from-eboro.api';
import { GetCommerceCategoriesApi } from '../../catalog/commerce/Services/get-commerce-categories.api';
import { GetAllBrandsApi } from './get-all-brands.api';
import { GetAllArticleTypesApi } from './get-all-article-types.api';
import { GetCommercialRelationshipsApi } from './get-commercial-relationships.api';
import { GetQualitativeVariablesApi } from './get-qualitative-variables.api';
import { GetQuantitativeVariablesApi } from './get-quantitative-variables.api';
import {
  CreditEvaluationMacroCriterionItem,
  QuestionItem,
  ReferenceSourceOptionItem,
} from '../Models/pending-requests.types';
import { GetEvaluationQuestionsApi } from './get-evaluation-questions.api';
import { GetQuestionBankApi } from './get-question-bank.api';
import { GetBusinessSituationsApi } from './get-business-situations.api';
import { GetReferenceSourcesApi } from './get-reference-sources.api';
import { GetAllCustomersApi } from '../../pic/Services/get-all-customers.api';
import { PicCustomersResponse } from '../../pic/Models/pic.types';
import { GetCreditQuestionnairesApi } from './get-credit-questionnaires.api';
import { GetCreditQuestionsApi } from './get-credit-questions.api';
import { GetCreditAnswersApi } from './get-credit-answers.api';
import { GetQuantitativeWeightsApi } from './get-quantitative-weights.api';
import { GetKinshipsApi } from './get-kinships.api';
import { GetMaritalStatusesApi } from './get-marital-statuses.api';
import type {
  CreditMacroCriterionAnswerItem,
  CreditMacroCriterionQuestionItem,
  CreditQuestionnaireItem,
  CreditEvaluationQuantitativeWeightItem,
} from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class PendingRequestsDataService {
  private readonly getAllBrandsApi = inject(GetAllBrandsApi);
  private readonly getAllArticleTypesApi = inject(GetAllArticleTypesApi);
  private readonly getCommercialRelationshipsApi = inject(GetCommercialRelationshipsApi);
  private readonly getQualitativeVariablesApi = inject(GetQualitativeVariablesApi);
  private readonly getQuantitativeVariablesApi = inject(GetQuantitativeVariablesApi);
  private readonly getEvaluationQuestionsApi = inject(GetEvaluationQuestionsApi);
  private readonly getQuestionBankApi = inject(GetQuestionBankApi);
  private readonly getBusinessSituationsApi = inject(GetBusinessSituationsApi);
  private readonly getCommerceCategoriesApi = inject(GetCommerceCategoriesApi);
  private readonly getCustomersFromEboroApi = inject(PendingRequestsGetCustomersFromEboroApi);
  private readonly createCustomerApi = inject(PendingRequestsCreateCustomerApi);
  private readonly getAllCustomersApi = inject(GetAllCustomersApi);
  private readonly getReferenceSourcesApi = inject(GetReferenceSourcesApi);
  private readonly getCreditQuestionnairesApi = inject(GetCreditQuestionnairesApi);
  private readonly getCreditQuestionsApi = inject(GetCreditQuestionsApi);
  private readonly getCreditAnswersApi = inject(GetCreditAnswersApi);
  private readonly getQuantitativeWeightsApi = inject(GetQuantitativeWeightsApi);
  private readonly getKinshipsApi = inject(GetKinshipsApi);
  private readonly getMaritalStatusesApi = inject(GetMaritalStatusesApi);

  getCustomersFromEboro(pageNumber: number, pageSize: number): Observable<PendingRequestCustomersResponse> {
    return this.getCustomersFromEboroApi.execute(pageNumber, pageSize);
  }

  getAllCompletedCustomers(pageNumber: number, pageSize: number): Observable<PicCustomersResponse> {
    return this.getAllCustomersApi.execute(pageNumber, pageSize);
  }

  getAllCommerceCategories(): Observable<unknown> {
    return this.getCommerceCategoriesApi.execute();
  }

  getAllBrands(): Observable<unknown> {
    return this.getAllBrandsApi.execute();
  }

  getAllArticleTypes(): Observable<unknown> {
    return this.getAllArticleTypesApi.execute();
  }

  getCommercialRelationships(): Observable<unknown> {
    return this.getCommercialRelationshipsApi.execute();
  }

  getBusinessSituations(): Observable<unknown> {
    return this.getBusinessSituationsApi.execute();
  }

  getQualitativeVariables(): Observable<CreditEvaluationMacroCriterionItem[]> {
    return this.getQualitativeVariablesApi.execute();
  }

  getQuantitativeVariables(): Observable<CreditEvaluationMacroCriterionItem[]> {
    return this.getQuantitativeVariablesApi.execute();
  }

  getReferenceSources(): Observable<ReferenceSourceOptionItem[]> {
    return this.getReferenceSourcesApi.execute();
  }

  getEvaluationQuestionsByVariable(
    macroCriterionId: number,
    level: number,
  ): Observable<EvaluationQuestionResponseItem[] | EvaluationQuestionsByVariableResponse> {
    return this.getEvaluationQuestionsApi.execute(macroCriterionId, level);
  }

  getAllBankQuestions(): Observable<QuestionItem[]> {
    return this.getQuestionBankApi.execute();
  }

  getCreditQuestionnaires(): Observable<CreditQuestionnaireItem[]> {
    return this.getCreditQuestionnairesApi.execute();
  }

  getCreditQuestions(params: {
    questionnaireId: number;
    macroCriterionId: number;
    referenceSourceId: number;
  }): Observable<CreditMacroCriterionQuestionItem[]> {
    return this.getCreditQuestionsApi.execute(params);
  }

  getCreditAnswers(questionId: number): Observable<CreditMacroCriterionAnswerItem[]> {
    return this.getCreditAnswersApi.execute(questionId);
  }

  getQuantitativeWeights(amount: number): Observable<CreditEvaluationQuantitativeWeightItem[]> {
    return this.getQuantitativeWeightsApi.execute(amount);
  }

  createCustomer(payload: FormData): Observable<string> {
    return this.createCustomerApi.execute(payload);
  }

  getKinships(): Observable<unknown> {
    return this.getKinshipsApi.execute();
  }

  getMaritalStatuses(): Observable<unknown> {
    return this.getMaritalStatusesApi.execute();
  }
}
