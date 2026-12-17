import * as React from 'react';
import { useMemo } from 'react';
import { type SetValue, useBoundProp } from '@elementor/editor-controls';
import { setDocumentModifiedStatus } from '@elementor/editor-documents';
import { useElement } from '@elementor/editor-editing-panel';
import { getWidgetsCache } from '@elementor/editor-elements';
import {
	type AnyTransformable,
	type PropType,
	type PropValue,
	type TransformablePropValue,
} from '@elementor/editor-props';
import { undoable } from '@elementor/editor-v1-adapters';
import { bindPopover, bindTrigger, ErrorBoundary, Popover, Tooltip, usePopupState } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useSanitizeOverridableProps } from '../../../hooks/use-sanitize-overridable-props';
import {
	componentOverridablePropTypeUtil,
	type ComponentOverridablePropValue,
} from '../../../prop-types/component-overridable-prop-type';
import { useComponentInstanceElement, useOverridablePropValue } from '../../../provider/overridable-prop-context';
import { useCurrentComponentId } from '../../../store/store';
import { type OverridableProp, type OverridableProps } from '../../../types';
import { getOverridableProp } from '../../../utils/get-overridable-prop';
import { resolveOverridePropValue } from '../../../utils/resolve-override-prop-value';
import { createComponentOverridableProp } from '../../store/actions/create-component-overridable-prop';
import { deleteComponentOverridableProp } from '../../store/actions/delete-component-overridable-prop';
import { updateOverridablePropParams } from '../../store/actions/update-overridable-prop-params';
import { Indicator } from './indicator';
import { OverridablePropForm } from './overridable-prop-form';

/**
 * Some consumers (e.g. repeater-based element controls) render field indicators outside
 * a `SettingsField`, where `OverridablePropIndicator` throws. This contains that instead
 * of crashing the panel.
 */
export function SafeOverridablePropIndicator() {
	return (
		<ErrorBoundary fallback={ null }>
			<OverridablePropIndicator />
		</ErrorBoundary>
	);
}

export function OverridablePropIndicator() {
	const { propType } = useBoundProp();
	const componentId = useCurrentComponentId();
	const overridableProps = useSanitizeOverridableProps( componentId );

	if ( ! isPropAllowed( propType ) || ! componentId || ! overridableProps ) {
		return null;
	}

	return <Content componentId={ componentId } overridableProps={ overridableProps } />;
}

type Props = {
	componentId: number;
	overridableProps?: OverridableProps;
};
export function Content( { componentId, overridableProps }: Props ) {
	const {
		element: { id: elementId },
		elementType,
	} = useElement();
	const { value, bind, propType, setValue: setElementOriginValue } = useBoundProp();

	const contextOverridableValue = useOverridablePropValue();
	const componentInstanceElement = useComponentInstanceElement();

	const { value: boundPropOverridableValue, setValue: setElementOverridableValue } = useBoundProp(
		componentOverridablePropTypeUtil
	);

	const makePropOverridable = useUndoableMakePropOverridable( {
		setElementOverridableValue,
		setElementOriginValue,
	} );

	/**
	 * This is intended to handle custom layout controls, such as <LinkControl />, which has <ControlLabel /> nested within it
	 * i.e. its bound prop value would be the one manipulated by the new <PropProvider /> thus won't be considered overridable
	 */
	const overridableValue = boundPropOverridableValue ?? contextOverridableValue;

	const popupState = usePopupState( {
		variant: 'popover',
	} );

	const triggerProps = bindTrigger( popupState );
	const popoverProps = bindPopover( popupState );

	const { elType } = getWidgetsCache()?.[ elementType.key ] ?? { elType: 'widget' };

	const handleSubmit = ( { label, group }: { label: string; group: string | null } ) => {
		const matchingOverridableProp = overridableValue
			? overridableProps?.props?.[ overridableValue.override_key ]
			: undefined;

		if ( matchingOverridableProp ) {
			// updating label / group of the existing overridable prop
			updateOverridablePropParams( {
				componentId,
				overrideKey: matchingOverridableProp.overrideKey,
				label,
				groupId: group,
			} );
		} else {
			// making the prop overridable for the first time
			const propTypeDefault = propType.default ?? {};

			const elementOriginValue = ( resolveOverridePropValue( overridableValue?.origin_value ) ??
				value ??
				propTypeDefault ) as AnyTransformable | null;

			const componentOverridablePropConfig: CreateComponentOverridablePropPayload = {
				componentId,
				overrideKey: overridableValue?.override_key ?? null,
				elementId: componentInstanceElement?.element.id ?? elementId,
				label,
				groupId: group,
				propKey: bind,
				elType: elType ?? 'widget',
				widgetType: componentInstanceElement?.elementType.key ?? elementType.key,
				originValue: elementOriginValue,
				executedBy: 'user',
			};

			makePropOverridable( { componentOverridablePropConfig, elementOriginValue } );
		}

		popupState.close();
	};

	const overridableConfig = overridableValue
		? getOverridableProp( { componentId, overrideKey: overridableValue.override_key } )
		: undefined;

	return (
		<>
			<Tooltip placement="top" title={ __( 'Override Property', 'elementor' ) }>
				<Indicator { ...triggerProps } isOpen={ !! popoverProps.open } isOverridable={ !! overridableValue } />
			</Tooltip>
			<Popover
				disableScrollLock
				anchorOrigin={ {
					vertical: 'bottom',
					horizontal: 'right',
				} }
				transformOrigin={ {
					vertical: 'top',
					horizontal: 'right',
				} }
				PaperProps={ {
					sx: { my: 2.5 },
				} }
				{ ...popoverProps }
			>
				<OverridablePropForm
					onSubmit={ handleSubmit }
					groups={ overridableProps?.groups.order.map( ( groupId ) => ( {
						value: groupId,
						label: overridableProps.groups.items[ groupId ].label,
					} ) ) }
					existingLabels={ Object.values( overridableProps?.props ?? {} ).map( ( prop ) => prop.label ) }
					currentValue={ overridableConfig }
				/>
			</Popover>
		</>
	);
}

function isPropAllowed( propType: PropType ) {
	return propType.meta.overridable !== false;
}

type CreateComponentOverridablePropPayload = Parameters< typeof createComponentOverridableProp >[ 0 ];

type DoPayload = {
	componentOverridablePropConfig: CreateComponentOverridablePropPayload;
	elementOriginValue: AnyTransformable | null;
};

type DoReturn = {
	createdOverridableProp: OverridableProp;
};

function useUndoableMakePropOverridable( {
	setElementOverridableValue,
	setElementOriginValue,
}: {
	setElementOverridableValue: SetValue< ComponentOverridablePropValue >;
	setElementOriginValue: SetValue< PropValue >;
} ) {
	return useMemo( () => {
		const makePropOverridable = ( { componentOverridablePropConfig, elementOriginValue }: DoPayload ): DoReturn => {
			const overridableProp = createComponentOverridableProp( componentOverridablePropConfig );

			setElementOverridableValue(
				{
					override_key: overridableProp.overrideKey,
					origin_value: elementOriginValue as TransformablePropValue< string, unknown >,
				},
				undefined,
				{ withHistory: false }
			);

			setDocumentModifiedStatus( true );

			return { createdOverridableProp: overridableProp };
		};

		return undoable(
			{
				do: ( { componentOverridablePropConfig, elementOriginValue }: DoPayload ): DoReturn => {
					return makePropOverridable( { componentOverridablePropConfig, elementOriginValue } );
				},

				undo: (
					{ componentOverridablePropConfig, elementOriginValue }: DoPayload,
					{ createdOverridableProp }: DoReturn
				) => {
					deleteComponentOverridableProp( {
						componentId: componentOverridablePropConfig.componentId,
						propKey: createdOverridableProp.overrideKey,
						executedBy: 'system',
						revertElementOverridable: false,
					} );

					setElementOriginValue( elementOriginValue, undefined, { withHistory: false } );
				},

				redo: (
					{ elementOriginValue, componentOverridablePropConfig }: DoPayload,
					{ createdOverridableProp }: DoReturn
				) => {
					return makePropOverridable( {
						componentOverridablePropConfig: {
							...componentOverridablePropConfig,
							overrideKey: createdOverridableProp.overrideKey,
						},
						elementOriginValue,
					} );
				},
			},
			{
				title: ( { componentOverridablePropConfig } ) => componentOverridablePropConfig.label,
				subtitle: __( 'property exposed', 'elementor' ),
			}
		);
	}, [ setElementOriginValue, setElementOverridableValue ] );
}
