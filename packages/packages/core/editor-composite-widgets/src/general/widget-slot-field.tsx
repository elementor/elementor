import * as React from 'react';
import { useEffect } from 'react';
import { highlightElement } from '@elementor/editor-canvas';
import { ControlFormLabel } from '@elementor/editor-controls';
import { type Removable, RemovableRow } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';
import { BorderCornersIcon } from '@elementor/icons';
import { Button, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { editSlot } from './edit-slot';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	label: string;
	partElement: WidgetPartElement | null;
	removable?: Removable | null;
};

const BUTTON_HEIGHT = 28;

export function WidgetSlotField( { label, partElement, removable }: Props ) {
	if ( ! partElement || removable?.isShown === false ) {
		return removable ? <RemovableRow removable={ removable } /> : null;
	}

	return (
		<Stack gap={ 1 }>
			{ removable ? <RemovableRow removable={ removable } /> : <ControlFormLabel>{ label }</ControlFormLabel> }
			<EditSlotButton slotId={ partElement.element.id } />
		</Stack>
	);
}

function EditSlotButton( { slotId }: { slotId: ElementID } ) {
	// The button can unmount while hovered, for example when its click switches the panel to the slot.
	useEffect( () => () => highlightElement( null ), [] );

	return (
		<Button
			size="small"
			variant="outlined"
			color="secondary"
			fullWidth
			startIcon={ <BorderCornersIcon fontSize="tiny" /> }
			onClick={ () => editSlot( slotId ) }
			onMouseEnter={ () => highlightElement( slotId ) }
			onMouseLeave={ () => highlightElement( null ) }
			sx={ { height: BUTTON_HEIGHT, lineHeight: 1 } }
		>
			{ __( 'Edit slot', 'elementor' ) }
		</Button>
	);
}
