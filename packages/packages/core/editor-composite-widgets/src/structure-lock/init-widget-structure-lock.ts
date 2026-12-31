import {
	registerFieldFocusHandler,
	registerStructureLockBypassOrigin,
	registerStructureLockInlineEditingGuard,
	registerStructureLockUi,
} from '@elementor/editor-canvas';
import { isContainerSlot, registerStructureLockOpening, type V1Element } from '@elementor/editor-elements';

import { findOwnerWidgetRoot, isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WIDGET_STRUCTURE_ORIGIN } from '../closed-structure/widget-structure-origin';
import { focusWidgetField } from '../general/field-focus';
import { initLockedWidgetSlots } from './init-locked-widget-slots';
import { isExposedInlineEditing } from './inline-editing-guard';

export const WIDGET_STRUCTURE_LOCK_UI_ID = 'composite-widgets';

export function initWidgetStructureLock() {
	registerStructureLockUi( { id: WIDGET_STRUCTURE_LOCK_UI_ID, condition: isRegisteredWidgetRoot } );
	registerStructureLockBypassOrigin( WIDGET_STRUCTURE_ORIGIN );
	registerStructureLockOpening( findWidgetOpenedBySlot );
	registerFieldFocusHandler( focusWidgetField );
	registerStructureLockInlineEditingGuard( isExposedInlineEditing );
	initLockedWidgetSlots();
}

export function findWidgetOpenedBySlot( element: V1Element ): V1Element | null {
	return isContainerSlot( element ) ? findOwnerWidgetRoot( element ) : null;
}
