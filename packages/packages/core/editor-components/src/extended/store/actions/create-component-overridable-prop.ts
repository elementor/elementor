import { type PropValue } from '@elementor/editor-props';
import { generateUniqueId } from '@elementor/utils';

import { componentsActions } from '../../../store/dispatchers';
import { componentsSelectors } from '../../../store/selectors';
import { type OriginPropFields, type OverridableProp } from '../../../types';
import { type ExecutedBy, trackComponentEvent } from '../../../utils/tracking';
import {
	addPropToGroup,
	ensureGroupInOrder,
	removePropsFromState,
	resolveOrCreateGroup,
} from '../utils/groups-transformers';

type Props = {
	componentId: number;
	overrideKey?: string;
	elementId: string;
	label: string;
	groupId: string | null;
	propKey: string;
	elType: string;
	widgetType: string;
	originValue: PropValue;
	originPropFields?: OriginPropFields;
	executedBy: ExecutedBy;
};

export function createComponentOverridableProp( {
	componentId,
	overrideKey,
	elementId,
	label,
	groupId,
	propKey,
	elType,
	widgetType,
	originValue,
	originPropFields,
	executedBy,
}: Props ): OverridableProp {
	const overridableProps = componentsSelectors.getOverridableProps( componentId );

	if ( ! overridableProps ) {
		throw new Error( `Component not found for componentId: ${ componentId }` );
	}

	const duplicatedTargetProps = Object.values( overridableProps.props ).filter(
		( prop ) => prop.elementId === elementId && prop.propKey === propKey
	);

	const { groups: groupsAfterResolve, groupId: currentGroupId } = resolveOrCreateGroup(
		overridableProps.groups,
		groupId ?? undefined
	);

	const overridableProp: OverridableProp = {
		overrideKey: overrideKey || generateUniqueId( 'prop' ),
		label,
		elementId,
		propKey,
		widgetType,
		elType,
		originValue,
		groupId: currentGroupId,
		originPropFields,
	};

	const stateAfterRemovingDuplicates = removePropsFromState(
		{ ...overridableProps, groups: groupsAfterResolve },
		duplicatedTargetProps
	);

	const props = {
		...stateAfterRemovingDuplicates.props,
		[ overridableProp.overrideKey ]: overridableProp,
	};

	let groups = addPropToGroup( stateAfterRemovingDuplicates.groups, currentGroupId, overridableProp.overrideKey );
	groups = ensureGroupInOrder( groups, currentGroupId );

	componentsActions.setOverridableProps( componentId, { props, groups } );

	const currentComponent = componentsSelectors.getCurrentComponent();
	trackComponentEvent( {
		action: 'propertyExposed',
		// TODO: remove `source` in version 4.4.0
		source: executedBy,
		executedBy,
		component_uid: currentComponent?.uid,
		property_id: overridableProp.overrideKey,
		property_path: propKey,
		property_name: label,
		element_type: widgetType ?? elType,
	} );

	return overridableProp;
}
