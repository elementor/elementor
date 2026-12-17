import { useMemo, useState } from 'react';

import { type OverridableProps } from '../../../types';
import { applyMultiSortableUpdate, hasDuplicateIds } from './apply-multi-sortable-update';
import { COMPONENT_PROP_GROUP_HEADERS_KEY } from './component-properties-sortable-ids';

type GroupData = {
	id: string;
	props: string[];
};

type UseMultiSortableSyncArgs = {
	currentComponentId: number;
	overridableProps: OverridableProps;
	groups: GroupData[];
	onPropertyDelete: ( propKey: string ) => void;
	onPropertyUpdate: ( overrideKey: string, data: { label: string; group: string | null } ) => void;
};

export function useMultiSortableSync( {
	currentComponentId,
	overridableProps,
	groups,
	onPropertyDelete,
	onPropertyUpdate,
}: UseMultiSortableSyncArgs ) {
	const [ syncNonce, setSyncNonce ] = useState( 0 );

	const handlePropertyDelete = ( propKey: string ) => {
		onPropertyDelete( propKey );
		setSyncNonce( ( n ) => n + 1 );
	};

	const handlePropertyUpdate = ( overrideKey: string, data: { label: string; group: string | null } ) => {
		const existing = overridableProps.props[ overrideKey ];
		const groupChanged = existing ? data.group !== existing.groupId : false;
		onPropertyUpdate( overrideKey, data );
		if ( groupChanged ) {
			setSyncNonce( ( n ) => n + 1 );
		}
	};

	const handleSortableChange = ( updated: Record< string, string[] > ) => {
		applyMultiSortableUpdate( updated, currentComponentId );
		if ( hasDuplicateIds( updated ) ) {
			setSyncNonce( ( n ) => n + 1 );
		}
	};

	const sortableValue = useMemo( () => {
		const headers = groups.map( ( g ) => g.id );
		const byGroup = Object.fromEntries( groups.map( ( g ) => [ g.id, [ ...g.props ] ] ) );
		return {
			[ COMPONENT_PROP_GROUP_HEADERS_KEY ]: headers,
			...byGroup,
		};
	}, [ groups ] );

	const sortableKey = `${ groups.length }:${ syncNonce }`;

	return {
		sortableKey,
		sortableValue,
		handlePropertyDelete,
		handlePropertyUpdate,
		handleSortableChange,
	};
}
