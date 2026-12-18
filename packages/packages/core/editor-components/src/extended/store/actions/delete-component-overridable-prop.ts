import { componentsActions } from '../../../store/dispatchers';
import { componentsSelectors } from '../../../store/selectors';
import { type ComponentId, type OverridableProp } from '../../../types';
import { type ExecutedBy, trackComponentEvent } from '../../../utils/tracking';
import { revertElementOverridableSetting } from '../../utils/revert-overridable-settings';
import { removePropFromAllGroups } from '../utils/groups-transformers';

type DeletePropParams = {
	componentId: ComponentId;
	propKey: string | string[];
	executedBy: ExecutedBy;
	revertElementOverridable?: boolean;
};

export function deleteComponentOverridableProp( {
	componentId,
	propKey,
	executedBy,
	revertElementOverridable = true,
}: DeletePropParams ): void {
	const overridableProps = componentsSelectors.getOverridableProps( componentId );

	if ( ! overridableProps || Object.keys( overridableProps.props ).length === 0 ) {
		return;
	}

	const propKeysToDelete = Array.isArray( propKey ) ? propKey : [ propKey ];
	const deletedProps: OverridableProp[] = [];

	for ( const key of propKeysToDelete ) {
		const prop = overridableProps.props[ key ];

		if ( ! prop ) {
			continue;
		}

		deletedProps.push( prop );
		if ( revertElementOverridable ) {
			revertElementOverridableSetting( prop.elementId, prop.propKey, prop.originValue, key );
		}
	}

	if ( deletedProps.length === 0 ) {
		return;
	}

	const remainingProps = Object.fromEntries(
		Object.entries( overridableProps.props ).filter( ( [ key ] ) => ! propKeysToDelete.includes( key ) )
	);

	const updatedGroups = removePropFromAllGroups( overridableProps.groups, propKey );

	componentsActions.setOverridableProps( componentId, {
		...overridableProps,
		props: remainingProps,
		groups: updatedGroups,
	} );

	const currentComponent = componentsSelectors.getCurrentComponent();

	for ( const prop of deletedProps ) {
		trackComponentEvent( {
			action: 'propertyRemoved',
			// TODO: remove `source` in version 4.4.0
			source: executedBy,
			executedBy,
			component_uid: currentComponent?.uid,
			property_id: prop.overrideKey,
			property_path: prop.propKey,
			property_name: prop.label,
			element_type: prop.widgetType ?? prop.elType,
		} );
	}
}
