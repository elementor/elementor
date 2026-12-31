import * as React from 'react';
import { useMemo } from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import {
	ElementProvider,
	hasNoneCell,
	type Removable,
	RemovableRow,
	SettingsControl,
	SettingsFieldStoreProvider,
	SettingsFieldTargetsProvider,
	useControlsByWidgetType,
} from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout, type ElementID } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';
import { Box } from '@elementor/ui';

import { type CompositeWidgetDefinition, type CompositeWidgetPartField } from '../types';
import { useFieldFocus } from './field-focus';
import { getRemovablePart, isSlotField } from './general-fields';
import { createHiddenPartStore, getHiddenPartElement } from './hidden-part';
import { findPartInDefinition } from './part-template';
import { useWidgetDefinition } from './use-widget-definition';
import { type WidgetPartElement } from './use-widget-part-elements';
import { WidgetSlotField } from './widget-slot-field';

const HIDDEN_PART_SESSION_SCOPE = 'hidden-parts';

type Props = {
	rootId: ElementID;
	// The element the part is toggled under (a repeater item, say); the root by default. Only fields toggled
	// under the root map to a single part and can take focus; repeater fields repeat their part names.
	scopeId?: ElementID;
	field: CompositeWidgetPartField;
	partElement: WidgetPartElement | null;
	removable?: Removable | null;
};

export function WidgetGeneralField( { rootId, scopeId = rootId, field, partElement, removable }: Props ) {
	const { part } = field.target;
	const focusRef = useFieldFocus< HTMLDivElement >( { rootId: scopeId === rootId ? rootId : undefined, part } );
	const definition = useWidgetDefinition( rootId );
	// A hidden part has no element, so its type comes from the template: the row then still knows its control.
	const partType = partElement?.element.type ?? getPartTemplateType( definition, part );
	const controls = useControlsByWidgetType( partType ?? '' );
	// A slot field has no prop: it gets no control of its own.
	const baseControl = isSlotField( field ) ? null : controls[ field.target.prop ];
	const control = baseControl ? toQuickAccessControl( baseControl, field.label ) : null;
	const removablePart = getRemovablePart( field ) ?? part;
	const hiddenPart = useMemo(
		() => ( { scopeId, removablePart, targetPart: part } ),
		[ scopeId, removablePart, part ]
	);
	const hiddenPartStore = useMemo( () => createHiddenPartStore( hiddenPart ), [ hiddenPart ] );
	const hiddenPartTargets = useMemo( () => [ scopeId ], [ scopeId ] );
	const isHidden = removable?.isShown === false;

	if ( isSlotField( field ) ) {
		return <WidgetSlotField label={ field.label } partElement={ partElement } removable={ removable } />;
	}

	// A hidden media part keeps its whole bar, with "None" pressed: picking from it shows the part with the pick.
	const hiddenPartElement =
		removable && isHidden && control && partType && hasNoneCell( control )
			? getHiddenPartElement( hiddenPart, partType )
			: null;

	if ( removable && control && hiddenPartElement ) {
		return (
			<ElementProvider { ...hiddenPartElement }>
				<SettingsFieldStoreProvider store={ hiddenPartStore }>
					<SettingsFieldTargetsProvider elementIds={ hiddenPartTargets }>
						<SessionStorageProvider prefix={ `${ scopeId }/${ HIDDEN_PART_SESSION_SCOPE }/${ part }` }>
							<SettingsControl control={ control } removable={ removable } />
						</SessionStorageProvider>
					</SettingsFieldTargetsProvider>
				</SettingsFieldStoreProvider>
			</ElementProvider>
		);
	}

	if ( ! partElement || ! control || isHidden ) {
		return removable ? <RemovableRow removable={ removable } control={ control } /> : null;
	}

	return (
		<Box ref={ focusRef }>
			<ElementProvider { ...partElement }>
				<SessionStorageProvider prefix={ partElement.element.id }>
					<SettingsControl control={ control } removable={ removable } />
				</SessionStorageProvider>
			</ElementProvider>
		</Box>
	);
}

function getPartTemplateType( definition: CompositeWidgetDefinition | null, part: string ): string | null {
	const node = definition ? findPartInDefinition( definition, part )?.partNode : null;

	return node?.widgetType || node?.elType || null;
}

const QUICK_ACCESS_CONTROL_VARIANT: ControlVariant = 'compact';

// Compact controls that sit beside their label instead of under it. The compact image and video controls draw
// their own row (label and bar), so their layout is `custom`.
const QUICK_ACCESS_LAYOUTS: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
	video: 'custom',
};

export function toQuickAccessControl( control: Control, label: string ): Control {
	const layout = QUICK_ACCESS_LAYOUTS[ control.value.type ];
	// Drop the control's promotion (e.g. Ally's "Improve" on Heading and Paragraph text). The widget's General tab
	// reuses each part atom's control, so the same promotion would repeat on every text field of the widget.
	// The atom's own settings panel still shows it.
	const { promotion: _promotion, ...props } = control.value.props ?? {};

	return {
		...control,
		value: {
			...control.value,
			label,
			props: { ...props, controlVariant: QUICK_ACCESS_CONTROL_VARIANT },
			...( layout && { meta: { ...control.value.meta, layout } } ),
		},
	};
}
