import * as React from 'react';
import { useMemo } from 'react';
import { PropKeyProvider, PropProvider, type SetValueMeta, useBoundProp } from '@elementor/editor-controls';
import { setDocumentModifiedStatus } from '@elementor/editor-documents';
import { type ElementID, getElementLabel, getElementSettings, updateElementSettings } from '@elementor/editor-elements';
import {
	type CreateOptions,
	type PropKey,
	type Props,
	responsiveFallbackChain,
	responsivePropTypeUtil,
} from '@elementor/editor-props';
import { type BreakpointId, useActiveBreakpoint, useBreakpoints } from '@elementor/editor-responsive';
import { undoable } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { useElement } from '../contexts/element-context';
import { useSettingsFieldTargets } from '../contexts/settings-field-targets-context';
import { useIsHiddenByAncestor } from '../hooks/use-is-hidden-by-ancestor';
import { isResponsivePropType } from '../utils/is-responsive-prop-type';
import {
	extractDependencyEffect,
	extractOrderedDependencies,
	getElementSettingsWithDefaults,
	getUpdatedValues,
	type Values,
} from '../utils/prop-dependency-utils';
import { createTopLevelObjectType } from './create-top-level-object-type';

type SettingsFieldProps = {
	bind: PropKey;
	propDisplayName: string;
	children: React.ReactNode;
};

const HISTORY_DEBOUNCE_WAIT = 800;
const DESKTOP_BREAKPOINT: BreakpointId = 'desktop';

export const SettingsField = ( { bind, children, propDisplayName }: SettingsFieldProps ) => {
	const {
		element: { id: elementId },
		elementType: { propsSchema, dependenciesPerTargetMapping = {} },
		settings: currentElementSettings,
	} = useElement();

	const value = { [ bind ]: currentElementSettings?.[ bind ] ?? null };
	const propType = createTopLevelObjectType( { schema: propsSchema } );
	const ownId = useMemo( () => [ elementId ], [ elementId ] );
	const targetIds = useSettingsFieldTargets() ?? ownId;

	const undoableUpdateElementProp = useUndoableUpdateElementProp( {
		elementId,
		targetIds,
		propDisplayName,
	} );

	const isHiddenByAncestor = useIsHiddenByAncestor( bind );

	const { isDisabled, isHidden } = extractDependencyEffect( bind, propsSchema, currentElementSettings );

	if ( isHidden || isHiddenByAncestor ) {
		return null;
	}

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const setValue = ( newValue: Values, _: CreateOptions = {}, meta?: SetValueMeta ) => {
		const { withHistory = true } = meta ?? {};
		const dependents = extractOrderedDependencies( dependenciesPerTargetMapping );

		const settingsWithDefaults = getElementSettingsWithDefaults( propsSchema, currentElementSettings );
		const settings = getUpdatedValues( newValue, dependents, propsSchema, settingsWithDefaults, elementId );
		if ( withHistory ) {
			undoableUpdateElementProp( settings );
		} else {
			updateElementSettings( { id: targetIds, props: settings, withHistory: false } );
		}
	};

	return (
		<PropProvider propType={ propType } value={ value } setValue={ setValue } isDisabled={ isDisabled }>
			<PropKeyProvider bind={ bind }>
				{ isResponsivePropType( propsSchema[ bind ] ) ? (
					<ResponsiveBinding>{ children }</ResponsiveBinding>
				) : (
					children
				) }
			</PropKeyProvider>
		</PropProvider>
	);
};

const ResponsiveBinding = ( { children }: { children: React.ReactNode } ) => {
	const { value, setValue, propType, disabled } = useBoundProp( responsivePropTypeUtil );
	const breakpoint = useActiveBreakpoint() ?? DESKTOP_BREAKPOINT;
	const activeBreakpoints = ( useBreakpoints() ?? [] ).map( ( { id } ) => id );

	const inherited = responsiveFallbackChain( breakpoint )
		.filter( ( key ) => key !== breakpoint && activeBreakpoints.includes( key as BreakpointId ) )
		.map( ( key ) => value?.[ key ] )
		.find( ( entry ) => entry !== null && entry !== undefined );

	return (
		<PropProvider
			propType={ propType }
			value={ value }
			setValue={ setValue }
			placeholder={ { [ breakpoint ]: inherited } }
			isDisabled={ () => disabled }
		>
			<PropKeyProvider bind={ breakpoint }>{ children }</PropKeyProvider>
		</PropProvider>
	);
};

function useUndoableUpdateElementProp( {
	elementId,
	targetIds,
	propDisplayName,
}: {
	elementId: ElementID;
	targetIds: ElementID[];
	propDisplayName: string;
} ) {
	return useMemo( () => {
		return undoable(
			{
				do: ( newSettings: Props ) => {
					const prevPropsById = Object.fromEntries(
						targetIds.map( ( id ) => [ id, getElementSettings( id, Object.keys( newSettings ) ) as Props ] )
					);

					updateElementSettings( { id: targetIds, props: newSettings, withHistory: false } );
					setDocumentModifiedStatus( true );

					return prevPropsById;
				},

				undo: ( {}, prevPropsById ) => {
					groupIdsByProps( prevPropsById ).forEach( ( { ids, props } ) =>
						updateElementSettings( { id: ids, props, withHistory: false } )
					);
				},
			},
			{
				title: getElementLabel( elementId ),
				// translators: %s is the name of the property that was edited.
				subtitle: __( '%s edited', 'elementor' ).replace( '%s', propDisplayName ),
				debounce: { wait: HISTORY_DEBOUNCE_WAIT },
			}
		);
	}, [ elementId, targetIds, propDisplayName ] );
}

function groupIdsByProps( propsById: Record< ElementID, Props > ): Array< { ids: ElementID[]; props: Props } > {
	const groups = new Map< string, { ids: ElementID[]; props: Props } >();

	Object.entries( propsById ).forEach( ( [ id, props ] ) => {
		const key = JSON.stringify( props );
		const group = groups.get( key ) ?? { ids: [], props };

		group.ids.push( id );
		groups.set( key, group );
	} );

	return [ ...groups.values() ];
}
