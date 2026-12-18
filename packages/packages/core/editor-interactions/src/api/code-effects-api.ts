import { type HttpResponse, httpService } from '@elementor/http-client';

const BASE_URL = 'elementor/v1';
const RESOURCE_URL = '/code-effects';

export type CodeEffectScope = 'global' | 'local';

export type CodeEffectEntity = {
	id: string;
	name: string;
	code: string;
	fx_version: number;
	params: unknown[];
	scope: CodeEffectScope;
	document_id: number | null;
	hash: string;
};

export type CodeEffectCreatePayload = {
	name: string;
	code: string;
	fx_version?: number;
	params?: unknown[];
	scope?: CodeEffectScope;
	document_id?: number;
};

export type CodeEffectUpdatePayload = Partial< CodeEffectCreatePayload >;

type CodeEffectsListResponse = HttpResponse< CodeEffectEntity[] >;
type CodeEffectResponse = HttpResponse< CodeEffectEntity >;
type CodeEffectDeleteResponse = HttpResponse< { deleted: boolean } >;

export const codeEffectsApiClient = {
	all: ( documentId?: number ) =>
		httpService().get< CodeEffectsListResponse >( `${ BASE_URL }${ RESOURCE_URL }`, {
			params: documentId ? { document_id: documentId } : undefined,
		} ),

	get: ( id: string ) => httpService().get< CodeEffectResponse >( `${ BASE_URL }${ RESOURCE_URL }/${ id }` ),

	create: ( payload: CodeEffectCreatePayload, documentId?: number ) =>
		httpService().post< CodeEffectResponse >( `${ BASE_URL }${ RESOURCE_URL }`, payload, {
			params: documentId ? { document_id: documentId } : undefined,
		} ),

	update: ( id: string, payload: CodeEffectUpdatePayload ) =>
		httpService().put< CodeEffectResponse >( `${ BASE_URL }${ RESOURCE_URL }/${ id }`, payload ),

	delete: ( id: string ) =>
		httpService().delete< CodeEffectDeleteResponse >( `${ BASE_URL }${ RESOURCE_URL }/${ id }` ),
};
