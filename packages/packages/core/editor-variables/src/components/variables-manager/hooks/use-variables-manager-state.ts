import { type SetStateAction, useCallback, useEffect, useRef, useState } from 'react';

import { buildOperationsArray, generateTempId } from '../../../batch-operations';
import { getVariables } from '../../../hooks/use-prop-variables';
import { hasPendingVariableChanges, savePendingVariableChanges } from '../../../mcp/pending-variable-changes';
import { service } from '../../../service';
import { STORAGE_UPDATED_EVENT, type TVariablesList } from '../../../storage';
import { generateDuplicateLabel } from '../../../utils/duplicate-label';
import { filterBySearch } from '../../../utils/filter-by-search';
import { isSameVariable, mergeUnsavedVariables } from '../../../utils/merge-unsaved-variables';
import { applySelectionFilters, variablesToList } from '../../../utils/variables-to-list';
import { getVariableTypes } from '../../../variables-registry/variable-type-registry';

export const useVariablesManagerState = () => {
	const [ variables, setVariablesState ] = useState( () => getVariables( false ) );
	const [ deletedVariables, setDeletedVariables ] = useState< string[] >( [] );
	const [ isSaveDisabled, setIsSaveDisabled ] = useState( false );
	const [ isDirty, setIsDirty ] = useState( hasPendingVariableChanges );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ searchValue, setSearchValue ] = useState( '' );

	const storedVariablesRef = useRef( variables );
	const variablesRef = useRef( variables );

	const setVariables = useCallback( ( next: SetStateAction< TVariablesList > ) => {
		variablesRef.current = typeof next === 'function' ? next( variablesRef.current ) : next;
		setVariablesState( variablesRef.current );
	}, [] );

	useEffect( () => {
		const handleStorageUpdated = () => {
			const stored = getVariables( false );
			const { variables: mergedVariables, unsavedIds } = mergeUnsavedVariables( {
				current: variablesRef.current,
				previousStored: storedVariablesRef.current,
				stored,
			} );

			storedVariablesRef.current = stored;
			setVariables( mergedVariables );
			setDeletedVariables( ( prev ) => prev.filter( ( id ) => unsavedIds.includes( id ) ) );
			setIsDirty( unsavedIds.length > 0 || hasPendingVariableChanges() );
		};

		window.addEventListener( STORAGE_UPDATED_EVENT, handleStorageUpdated );

		return () => {
			window.removeEventListener( STORAGE_UPDATED_EVENT, handleStorageUpdated );
		};
	}, [ setVariables ] );

	const handleOnChange = useCallback(
		( newVariables: TVariablesList ) => {
			const hasChanges = Object.entries( newVariables ).some(
				( [ id, newVar ] ) => ! isSameVariable( variables[ id ], newVar )
			);

			if ( hasChanges ) {
				setVariables( ( prev ) => ( { ...prev, ...newVariables } ) );
				setIsDirty( true );
			}
		},
		[ variables, setVariables ]
	);

	const createVariable = useCallback(
		( type: string, defaultName: string, defaultValue: string ) => {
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
		},
		[ setVariables ]
	);

	const duplicateVariable = useCallback(
		( sourceId: string ): string => {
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
		},
		[ setVariables ]
	);

	const handleDeleteVariable = useCallback(
		( itemId: string ) => {
			setDeletedVariables( ( prev ) => [ ...prev, itemId ] );
			setVariables( ( prev ) => ( { ...prev, [ itemId ]: { ...prev[ itemId ], deleted: true } } ) );
			setIsDirty( true );
		},
		[ setVariables ]
	);

	const handleStartSync = useCallback(
		( itemId: string ) => {
			setVariables( ( prev ) => ( {
				...prev,
				[ itemId ]: { ...prev[ itemId ], sync_to_v3: true },
			} ) );
			setIsDirty( true );
		},
		[ setVariables ]
	);

	const handleStopSync = useCallback(
		( itemId: string ) => {
			setVariables( ( prev ) => ( {
				...prev,
				[ itemId ]: { ...prev[ itemId ], sync_to_v3: false },
			} ) );
			setIsDirty( true );
		},
		[ setVariables ]
	);

	const handleSearch = ( searchTerm: string ) => {
		setSearchValue( searchTerm );
	};

	const resetToStoredVariables = useCallback( () => {
		const stored = getVariables( false );

		storedVariablesRef.current = stored;
		setVariables( stored );
		setDeletedVariables( [] );
		setIsDirty( hasPendingVariableChanges() );
	}, [ setVariables ] );

	const handleSave = useCallback( async (): Promise< { success: boolean } > => {
		const originalVariables = getVariables( false );
		setIsSaving( true );
		await savePendingVariableChanges( buildOperationsArray( originalVariables, variables, deletedVariables ) );
		resetToStoredVariables();
		await service.load();
		resetToStoredVariables();

		return { success: true };
	}, [ variables, deletedVariables, resetToStoredVariables ] );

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
