import { useCallback, useEffect, useState } from 'react';

import { buildOperationsArray, generateTempId } from '../../../batch-operations';
import { getVariables } from '../../../hooks/use-prop-variables';
import { hasPendingVariableChanges, savePendingVariableChanges } from '../../../mcp/pending-variable-changes';
import { service } from '../../../service';
import { STORAGE_UPDATED_EVENT, type TVariablesList } from '../../../storage';
import { generateDuplicateLabel } from '../../../utils/duplicate-label';
import { filterBySearch } from '../../../utils/filter-by-search';
import { applySelectionFilters, variablesToList } from '../../../utils/variables-to-list';
import { getVariableTypes } from '../../../variables-registry/variable-type-registry';

export const useVariablesManagerState = () => {
	const [ variables, setVariables ] = useState( () => getVariables( false ) );
	const [ deletedVariables, setDeletedVariables ] = useState< string[] >( [] );
	const [ isSaveDisabled, setIsSaveDisabled ] = useState( false );
	const [ isDirty, setIsDirty ] = useState( hasPendingVariableChanges );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ searchValue, setSearchValue ] = useState( '' );

	useEffect( () => {
		const handleStorageUpdated = () => {
			setVariables( getVariables( false ) );
			setDeletedVariables( [] );
			setIsDirty( hasPendingVariableChanges() );
		};

		window.addEventListener( STORAGE_UPDATED_EVENT, handleStorageUpdated );

		return () => {
			window.removeEventListener( STORAGE_UPDATED_EVENT, handleStorageUpdated );
		};
	}, [] );

	const handleOnChange = useCallback(
		( newVariables: TVariablesList ) => {
			const hasChanges = Object.entries( newVariables ).some( ( [ id, newVar ] ) => {
				const existingVar = variables[ id ];
				if ( ! existingVar ) {
					return true;
				}
				return (
					existingVar.label !== newVar.label ||
					existingVar.value !== newVar.value ||
					existingVar.order !== newVar.order ||
					existingVar.type !== newVar.type ||
					( existingVar.sync_to_v3 ?? false ) !== ( newVar.sync_to_v3 ?? false )
				);
			} );

			if ( hasChanges ) {
				setVariables( { ...variables, ...newVariables } );
				setIsDirty( true );
			}
		},
		[ variables ]
	);

	const createVariable = useCallback( ( type: string, defaultName: string, defaultValue: string ) => {
		const newId = generateTempId();
		const newVariable = {
			id: newId,
			label: defaultName.trim(),
			value: defaultValue.trim(),
			type,
		};

		setVariables( ( prev ) => ( { ...prev, [ newId ]: newVariable } ) );
		setIsDirty( true );

		return newId;
	}, [] );

	const duplicateVariable = useCallback( ( sourceId: string ): string => {
		const newId = generateTempId();

		setVariables( ( prev ) => {
			const source = prev[ sourceId ];
			if ( ! source || source.deleted ) {
				return prev;
			}

			const existingLabels = Object.values( prev )
				.filter( ( v ) => ! v.deleted )
				.map( ( v ) => v.label );

			return {
				...prev,
				[ newId ]: {
					label: generateDuplicateLabel( source.label, existingLabels ),
					value: source.value,
					type: source.type,
				},
			};
		} );

		setIsDirty( true );
		return newId;
	}, [] );

	const handleDeleteVariable = useCallback( ( itemId: string ) => {
		setDeletedVariables( ( prev ) => [ ...prev, itemId ] );
		setVariables( ( prev ) => ( { ...prev, [ itemId ]: { ...prev[ itemId ], deleted: true } } ) );
		setIsDirty( true );
	}, [] );

	const handleStartSync = useCallback( ( itemId: string ) => {
		setVariables( ( prev ) => ( {
			...prev,
			[ itemId ]: { ...prev[ itemId ], sync_to_v3: true },
		} ) );
		setIsDirty( true );
	}, [] );

	const handleStopSync = useCallback( ( itemId: string ) => {
		setVariables( ( prev ) => ( {
			...prev,
			[ itemId ]: { ...prev[ itemId ], sync_to_v3: false },
		} ) );
		setIsDirty( true );
	}, [] );

	const handleSearch = ( searchTerm: string ) => {
		setSearchValue( searchTerm );
	};

	const handleSave = useCallback( async (): Promise< { success: boolean } > => {
		const originalVariables = getVariables( false );
		setIsSaving( true );
		await savePendingVariableChanges( buildOperationsArray( originalVariables, variables, deletedVariables ) );
		await service.load();

		setVariables( service.variables() );
		setDeletedVariables( [] );
		setIsDirty( hasPendingVariableChanges() );

		return { success: true };
	}, [ variables, deletedVariables ] );

	const filteredVariables = useCallback( () => {
		const list = variablesToList( variables ).filter( ( v ) => ! v.deleted );
		const typeFiltered = applySelectionFilters( list, getVariableTypes() );
		const searchFiltered = filterBySearch( typeFiltered, searchValue );

		return Object.fromEntries( searchFiltered.map( ( { key, ...rest } ) => [ key, rest ] ) );
	}, [ variables, searchValue ] );

	return {
		variables: filteredVariables(),
		deletedVariables,
		isDirty,
		isSaveDisabled,
		handleOnChange,
		createVariable,
		duplicateVariable,
		handleDeleteVariable,
		handleStartSync,
		handleStopSync,
		handleSave,
		isSaving,
		handleSearch,
		searchValue,
		setIsSaving,
		setIsSaveDisabled,
	};
};
