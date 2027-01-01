import { type SetStateAction, useCallback, useEffect, useRef, useState } from 'react';

import { buildOperationsArray, generateTempId } from '../../../batch-operations';
import { getVariables } from '../../../hooks/use-prop-variables';
import { hasPendingVariableChanges, savePendingVariableChanges } from '../../../mcp/pending-variable-changes';
import { service } from '../../../service';
import { STORAGE_UPDATED_EVENT, type TVariablesList } from '../../../storage';
import { generateDuplicateLabel } from '../../../utils/duplicate-label';
import { filterBySearch } from '../../../utils/filter-by-search';
import { filterByType } from '../../../utils/filter-by-type';
import { isSameVariable, mergeUnsavedVariables } from '../../../utils/merge-unsaved-variables';
import { applySelectionFilters, variablesToList } from '../../../utils/variables-to-list';
import { getVariableType, getVariableTypes } from '../../../variables-registry/variable-type-registry';

export const useVariablesManagerState = () => {
	const [ variables, setVariablesState ] = useState( () => getVariables( false ) );
	const [ deletedVariables, setDeletedVariables ] = useState< string[] >( [] );
	const [ isSaveDisabled, setIsSaveDisabled ] = useState( false );
	const [ isDirty, setIsDirty ] = useState( hasPendingVariableChanges );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ searchValue, setSearchValue ] = useState( '' );
	const [ selectedTypes, setSelectedTypes ] = useState< string[] >( [] );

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

	const includeTypeInActiveFilter = useCallback( ( typeKey: string ) => {
		const variableType = getVariableType( typeKey )?.variableType;

		setSelectedTypes( ( prev ) => {
			const isVisible = ! prev.length || prev.includes( variableType );

			return isVisible || ! variableType ? prev : [ ...prev, variableType ];
		} );
	}, [] );

	const revealVariable = ( id: string ) => {
		if ( variables[ id ] ) {
			includeTypeInActiveFilter( variables[ id ].type );
		}
	};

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
			includeTypeInActiveFilter( type );
			setIsDirty( true );

			return newId;
		},
		[ setVariables, includeTypeInActiveFilter ]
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

	const allVariables = Object.fromEntries( Object.entries( variables ).filter( ( [ , { deleted } ] ) => ! deleted ) );

	const filteredVariables = useCallback( () => {
		const list = variablesToList( variables ).filter( ( v ) => ! v.deleted );
		const selectionFiltered = applySelectionFilters( list, getVariableTypes() );
		const typeFiltered = filterByType( selectionFiltered, selectedTypes );
		const searchFiltered = filterBySearch( typeFiltered, searchValue );

		return Object.fromEntries( searchFiltered.map( ( { key, ...rest } ) => [ key, rest ] ) );
	}, [ variables, searchValue, selectedTypes ] );

	return {
		variables: filteredVariables(),
		allVariables,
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
		selectedTypes,
		setSelectedTypes,
		revealVariable,
		setIsSaving,
		setIsSaveDisabled,
	};
};
