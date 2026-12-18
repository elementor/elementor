import { useMutation, useQuery, useQueryClient } from '@elementor/query';

import {
	type CodeEffectCreatePayload,
	type CodeEffectEntity,
	codeEffectsApiClient,
	type CodeEffectUpdatePayload,
} from '../api/code-effects-api';

const codeEffectsQueryKey = ( documentId?: number ) => [ 'code-effects', documentId ?? 'global' ];

export const useCodeEffects = ( documentId?: number ) => {
	const query = useQuery( {
		queryKey: codeEffectsQueryKey( documentId ),
		queryFn: async () => {
			const response = await codeEffectsApiClient.all( documentId );

			return response.data;
		},
	} );

	return {
		codeEffects: query.data ?? [],
		isLoading: query.isLoading,
		refetch: query.refetch,
	};
};

const invalidateCodeEffects = ( queryClient: ReturnType< typeof useQueryClient >, documentId?: number ) => {
	queryClient.invalidateQueries( { queryKey: codeEffectsQueryKey( documentId ) } );
};

export const useCreateCodeEffect = ( documentId?: number ) => {
	const queryClient = useQueryClient();

	return useMutation( {
		mutationFn: ( payload: CodeEffectCreatePayload ) => codeEffectsApiClient.create( payload, documentId ),
		onSuccess: () => invalidateCodeEffects( queryClient, documentId ),
	} );
};

export const useUpdateCodeEffect = ( documentId?: number ) => {
	const queryClient = useQueryClient();

	return useMutation( {
		mutationFn: ( { id, payload }: { id: string; payload: CodeEffectUpdatePayload } ) =>
			codeEffectsApiClient.update( id, payload ),
		onSuccess: () => invalidateCodeEffects( queryClient, documentId ),
	} );
};

export const useDeleteCodeEffect = ( documentId?: number ) => {
	const queryClient = useQueryClient();

	return useMutation( {
		mutationFn: ( id: string ) => codeEffectsApiClient.delete( id ),
		onSuccess: () => invalidateCodeEffects( queryClient, documentId ),
	} );
};

export type { CodeEffectEntity };
