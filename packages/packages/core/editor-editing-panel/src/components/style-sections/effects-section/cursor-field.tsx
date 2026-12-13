import * as React from 'react';
import { SelectControl } from '@elementor/editor-controls';
import { cursorPropTypeUtil } from '@elementor/editor-props';
import { __ } from '@wordpress/i18n';

import { StylesField, type StylesFieldLabelProps } from '../../../controls-registry/styles-field';
import { StylesFieldLayout } from '../../styles-field-layout';

const CURSOR_LABEL = __( 'Cursor', 'elementor' );

const cursorGroups = [
	{
		label: __( 'General', 'elementor' ),
		options: [
			{ label: __( 'Auto', 'elementor' ), value: 'auto' },
			{ label: __( 'Default', 'elementor' ), value: 'default' },
			{ label: __( 'None', 'elementor' ), value: 'none' },
		],
	},
	{
		label: __( 'Links and status', 'elementor' ),
		options: [
			{ label: __( 'Context menu', 'elementor' ), value: 'context-menu' },
			{ label: __( 'Help', 'elementor' ), value: 'help' },
			{ label: __( 'Pointer', 'elementor' ), value: 'pointer' },
			{ label: __( 'Progress', 'elementor' ), value: 'progress' },
			{ label: __( 'Wait', 'elementor' ), value: 'wait' },
		],
	},
	{
		label: __( 'Selection', 'elementor' ),
		options: [
			{ label: __( 'Cell', 'elementor' ), value: 'cell' },
			{ label: __( 'Crosshair', 'elementor' ), value: 'crosshair' },
			{ label: __( 'Text', 'elementor' ), value: 'text' },
			{ label: __( 'Vertical text', 'elementor' ), value: 'vertical-text' },
		],
	},
	{
		label: __( 'Drag and drop', 'elementor' ),
		options: [
			{ label: __( 'Alias', 'elementor' ), value: 'alias' },
			{ label: __( 'Copy', 'elementor' ), value: 'copy' },
			{ label: __( 'Move', 'elementor' ), value: 'move' },
			{ label: __( 'No drop', 'elementor' ), value: 'no-drop' },
			{ label: __( 'Not allowed', 'elementor' ), value: 'not-allowed' },
			{ label: __( 'Grab', 'elementor' ), value: 'grab' },
			{ label: __( 'Grabbing', 'elementor' ), value: 'grabbing' },
		],
	},
	{
		label: __( 'Resizing and scrolling', 'elementor' ),
		options: [
			{ label: __( 'All scroll', 'elementor' ), value: 'all-scroll' },
			{ label: __( 'Column resize', 'elementor' ), value: 'col-resize' },
			{ label: __( 'Row resize', 'elementor' ), value: 'row-resize' },
			{ label: __( 'N resize', 'elementor' ), value: 'n-resize' },
			{ label: __( 'E resize', 'elementor' ), value: 'e-resize' },
			{ label: __( 'S resize', 'elementor' ), value: 's-resize' },
			{ label: __( 'W resize', 'elementor' ), value: 'w-resize' },
			{ label: __( 'NE resize', 'elementor' ), value: 'ne-resize' },
			{ label: __( 'NW resize', 'elementor' ), value: 'nw-resize' },
			{ label: __( 'SE resize', 'elementor' ), value: 'se-resize' },
			{ label: __( 'SW resize', 'elementor' ), value: 'sw-resize' },
			{ label: __( 'EW resize', 'elementor' ), value: 'ew-resize' },
			{ label: __( 'NS resize', 'elementor' ), value: 'ns-resize' },
			{ label: __( 'NESW resize', 'elementor' ), value: 'nesw-resize' },
			{ label: __( 'NWSE resize', 'elementor' ), value: 'nwse-resize' },
		],
	},
	{
		label: __( 'Zoom', 'elementor' ),
		options: [
			{ label: __( 'Zoom in', 'elementor' ), value: 'zoom-in' },
			{ label: __( 'Zoom out', 'elementor' ), value: 'zoom-out' },
		],
	},
];

export const CursorField = ( { label = CURSOR_LABEL }: StylesFieldLabelProps ) => {
	return (
		<StylesField bind="cursor" propDisplayName={ label }>
			<StylesFieldLayout label={ label }>
				<SelectControl groups={ cursorGroups } ariaLabel={ label } propTypeUtil={ cursorPropTypeUtil } />
			</StylesFieldLayout>
		</StylesField>
	);
};
