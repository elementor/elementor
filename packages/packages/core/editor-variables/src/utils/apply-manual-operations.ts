import { type BatchOperation } from '../api';

export const getOperationVariableId = ( operation: BatchOperation ) => operation.id ?? operation.variable?.id;

export const applyManualOperations = ( queued: BatchOperation[], manual: BatchOperation[] ): BatchOperation[] =>
	manual.reduce( applyManualOperation, queued );

function applyManualOperation( operations: BatchOperation[], manual: BatchOperation ): BatchOperation[] {
	const id = getOperationVariableId( manual );
	const isSameTarget = ( operation: BatchOperation ) => getOperationVariableId( operation ) === id;

	if ( manual.type === 'delete' ) {
		return applyManualDeletion( operations, manual, isSameTarget );
	}

	if ( manual.type === 'update' ) {
		const editedOperations = operations.map( ( operation ) =>
			isSameTarget( operation )
				? { ...operation, variable: { ...operation.variable, ...manual.variable } }
				: operation
		);

		return [ ...editedOperations, manual ];
	}

	return [ ...operations, manual ];
}

function applyManualDeletion(
	operations: BatchOperation[],
	deletion: BatchOperation,
	isSameTarget: ( operation: BatchOperation ) => boolean
): BatchOperation[] {
	const firstIndex = operations.findIndex( isSameTarget );

	if ( firstIndex === -1 ) {
		return [ ...operations, deletion ];
	}

	const isUnsavedCreation = operations[ firstIndex ].type === 'create';

	return operations.flatMap( ( operation, index ) => {
		if ( ! isSameTarget( operation ) ) {
			return [ operation ];
		}

		return index === firstIndex && ! isUnsavedCreation ? [ deletion ] : [];
	} );
}
