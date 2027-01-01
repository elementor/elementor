import { capitalize } from '@elementor/utils';

import { type TVariablesList } from '../storage';
import { getVariableType, getVariableTypes } from '../variables-registry/variable-type-registry';

export type TypeFilterOption = {
	type: string;
	label: string;
	count: number;
};

export function filterByType< T extends { type: string } >( variables: T[], selectedTypes: string[] ): T[] {
	if ( ! selectedTypes.length ) {
		return variables;
	}

	return variables.filter( ( { type } ) => selectedTypes.includes( getVariableType( type )?.variableType ) );
}

export function getTypeFilterOptions( variables: TVariablesList ): TypeFilterOption[] {
	const variablesList = Object.values( variables );
	const uniqueTypes = new Set( Object.values( getVariableTypes() ).map( ( { variableType } ) => variableType ) );

	return [ ...uniqueTypes ].map( ( type ) => ( {
		type,
		label: capitalize( type ),
		count: filterByType( variablesList, [ type ] ).length,
	} ) );
}
