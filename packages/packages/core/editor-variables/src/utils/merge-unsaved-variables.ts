import { type TVariable, type TVariablesList } from '../storage';

type MergeParams = {
	current: TVariablesList;
	previousStored: TVariablesList;
	stored: TVariablesList;
};

export const isSameVariable = ( first?: TVariable, second?: TVariable ): boolean => {
	if ( ! first || ! second ) {
		return first === second;
	}

	return (
		first.label === second.label &&
		first.value === second.value &&
		first.order === second.order &&
		first.type === second.type &&
		( first.sync_to_v3 ?? false ) === ( second.sync_to_v3 ?? false ) &&
		( first.deleted ?? false ) === ( second.deleted ?? false )
	);
};

export const mergeUnsavedVariables = ( { current, previousStored, stored }: MergeParams ) => {
	const unsaved = Object.fromEntries(
		Object.entries( current ).filter( ( [ id, variable ] ) => {
			const isEditedByUser = ! isSameVariable( variable, previousStored[ id ] );
			const isUnchangedInStorage = isSameVariable( previousStored[ id ], stored[ id ] );

			return isEditedByUser && isUnchangedInStorage;
		} )
	);

	return { variables: { ...stored, ...unsaved }, unsavedIds: Object.keys( unsaved ) };
};
