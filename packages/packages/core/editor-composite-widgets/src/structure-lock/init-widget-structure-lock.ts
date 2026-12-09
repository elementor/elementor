import {
	registerFieldFocusHandler,
	registerStructureLockBypassOrigin,
	registerStructureLockInlineEditingGuard,
	registerStructureLockUi,
} from '@elementor/editor-canvas';

import { isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WIDGET_STRUCTURE_ORIGIN } from '../closed-structure/widget-structure-origin';
import { focusWidgetField } from '../general/field-focus';
import { isExposedInlineEditing } from './inline-editing-guard';

export const WIDGET_STRUCTURE_LOCK_UI_ID = 'composite-widgets';

export function initWidgetStructureLock() {
	registerStructureLockUi( { id: WIDGET_STRUCTURE_LOCK_UI_ID, condition: isRegisteredWidgetRoot } );
	registerStructureLockBypassOrigin( WIDGET_STRUCTURE_ORIGIN );
	registerFieldFocusHandler( focusWidgetField );
	registerStructureLockInlineEditingGuard( isExposedInlineEditing );
}
