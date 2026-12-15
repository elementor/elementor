import { getElementType, type V1ElementData } from '@elementor/editor-elements';
import { type PropValue } from '@elementor/editor-props';
import { AxiosError } from '@elementor/http-client';
import { generateUniqueId } from '@elementor/utils';

import { apiClient } from '../../api';
import { type OverridableProps } from '../../types';

export type OverridablePropsInput = {
	props: Record< string, { elementId: string; propKey: string; label: string; group?: string } >;
};

type PropertyGroup = OverridableProps[ 'groups' ][ 'items' ][ string ];

export type LocalComponentPlan = {
	uid: string;
	element: V1ElementData;
	overridableProps?: OverridableProps;
};

export async function buildAndValidateComponentLocally(
	element: V1ElementData,
	componentName: string,
	overridablePropsInput: OverridablePropsInput | undefined,
	groups: string[]
): Promise< LocalComponentPlan > {
	const groupsWithDefaultGroup = groups.indexOf( 'Default' ) >= 0 ? [ ...groups ] : [ 'Default', ...groups ];
	const propertyGroups: PropertyGroup[] = groupsWithDefaultGroup.map( ( groupName ) => ( {
		id: generateUniqueId( 'group' ),
		label: groupName,
		props: < string[] >[],
	} ) );

	const overridableProps = overridablePropsInput
		? enrichOverridableProps( overridablePropsInput, element, propertyGroups )
		: undefined;

	if ( overridableProps ) {
		updateElementDataWithOverridableProps( element, overridableProps );
	}

	const uid = generateUniqueId( 'component' );

	try {
		await apiClient.validate( {
			items: [
				{ uid, title: componentName, elements: [ element ], settings: { overridable_props: overridableProps } },
			],
		} );
	} catch ( error: unknown ) {
		if ( error instanceof AxiosError ) {
			throw new Error( error.response?.data.message );
		}
		throw new Error( 'Unknown error' );
	}

	return { uid, element, overridableProps };
}

function enrichOverridableProps(
	input: OverridablePropsInput,
	rootElement: V1ElementData,
	propertyGroups: PropertyGroup[]
): OverridableProps {
	const enrichedProps: OverridableProps[ 'props' ] = {};
	const enrichedGroups: OverridableProps[ 'groups' ][ 'items' ] = {};
	const defaultGroup = propertyGroups.find( ( g ) => g.label === 'Default' );

	if ( ! defaultGroup ) {
		throw new Error( 'Internal mcp error: could not generate default group' );
	}

	Object.entries( input.props ).forEach( ( [ , prop ] ) => {
		const { elementId, propKey, label, group = 'Default' } = prop;
		const targetGroup = propertyGroups.find( ( g ) => g.label === group ) || defaultGroup;
		const targetGroupId = targetGroup.id;
		const element = findElementById( rootElement, elementId );

		if ( ! element ) {
			throw new Error( `Element with ID "${ elementId }" not found in component` );
		}

		const elType = element.elType;
		const widgetType = element.widgetType || element.elType;

		const elementType = getElementType( widgetType );

		if ( ! elementType ) {
			throw new Error(
				`Element type "${ widgetType }" is not atomic or does not have a settings schema. ` +
					`Cannot expose property "${ propKey }" for element "${ elementId }".`
			);
		}

		if ( ! elementType.propsSchema[ propKey ] ) {
			const availableProps = Object.keys( elementType.propsSchema ).join( ', ' );
			throw new Error(
				`Property "${ propKey }" does not exist in element "${ elementId }" (type: ${ widgetType }). ` +
					`Available properties: ${ availableProps }`
			);
		}

		const overrideKey = generateUniqueId( 'prop' );
		const originValue = element.settings?.[ propKey ]
			? ( element.settings[ propKey ] as PropValue )
			: elementType.propsSchema[ propKey ].default ?? null;

		if ( ! enrichedGroups[ targetGroupId ] ) {
			enrichedGroups[ targetGroupId ] = {
				id: targetGroupId,
				label: targetGroup.label,
				props: [],
			};
		}
		enrichedGroups[ targetGroupId ].props.push( overrideKey );

		enrichedProps[ overrideKey ] = {
			overrideKey,
			label,
			elementId,
			propKey,
			elType,
			widgetType,
			originValue,
			groupId: targetGroupId,
		};
	} );

	return {
		props: enrichedProps,
		groups: {
			items: enrichedGroups,
			order: propertyGroups.filter( ( g ) => enrichedGroups[ g.id ] ).map( ( g ) => g.id ),
		},
	};
}

function updateElementDataWithOverridableProps( rootElement: V1ElementData, overridableProps: OverridableProps ) {
	Object.values( overridableProps.props ).forEach( ( prop ) => {
		const element = findElementById( rootElement, prop.elementId );

		if ( ! element || ! element.settings ) {
			return;
		}

		element.settings[ prop.propKey ] = {
			$$type: 'overridable',
			value: {
				override_key: prop.overrideKey,
				origin_value: prop.originValue,
			},
		};
	} );
}

function findElementById( root: V1ElementData, targetId: string ): V1ElementData | null {
	if ( root.id === targetId ) {
		return root;
	}

	if ( root.elements ) {
		for ( const child of root.elements ) {
			const found = findElementById( child, targetId );
			if ( found ) {
				return found;
			}
		}
	}

	return null;
}
