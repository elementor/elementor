import { setDocumentModifiedStatus } from '@elementor/editor-documents';

import { componentsActions } from '../../../store/dispatchers';
import { componentsSelectors } from '../../../store/selectors';
import { COMPONENT_PROP_GROUP_HEADERS_KEY } from './component-properties-sortable-ids';

export function hasDuplicateIds( updated: Record< string, string[] > ): boolean {
	return Object.entries( updated ).some(
		( [ key, ids ] ) =>
			key !== COMPONENT_PROP_GROUP_HEADERS_KEY && Array.isArray( ids ) && ids.length !== new Set( ids ).size
	);
}

export function applyMultiSortableUpdate( updated: Record< string, string[] >, currentComponentId: number ): void {
	const latest = componentsSelectors.getOverridableProps( currentComponentId );
	if ( ! latest ) {
		return;
	}

	const newOrder = updated[ COMPONENT_PROP_GROUP_HEADERS_KEY ] ?? [];
	const { items, props } = buildGroupsAndProps( updated, latest );

	componentsActions.setOverridableProps( currentComponentId, {
		...latest,
		props,
		groups: {
			items,
			order: newOrder.filter( ( id ) => id in items ),
		},
	} );
	setDocumentModifiedStatus( true );
}

type LatestState = NonNullable< ReturnType< typeof componentsSelectors.getOverridableProps > >;

function buildGroupsAndProps( updated: Record< string, string[] >, latest: LatestState ) {
	const items = { ...latest.groups.items };
	const props = { ...latest.props };

	for ( const [ groupId, propKeys ] of Object.entries( updated ) ) {
		if ( groupId === COMPONENT_PROP_GROUP_HEADERS_KEY || ! Array.isArray( propKeys ) ) {
			continue;
		}

		// Workaround: UnstableSortable (mode="multiple") reports duplicate IDs during same-group reorder.
		const uniquePropKeys = [ ...new Set( propKeys ) ];

		const group = items[ groupId ];
		if ( group ) {
			items[ groupId ] = { ...group, props: uniquePropKeys };
		}

		for ( const propKey of uniquePropKeys ) {
			const prop = props[ propKey ];
			if ( prop && prop.groupId !== groupId ) {
				props[ propKey ] = { ...prop, groupId };
			}
		}
	}

	return { items, props };
}
