import { commandEndEvent, windowEvent } from '@elementor/editor-v1-adapters';

export const STRUCTURE_COMMAND_EVENTS = [
	commandEndEvent( 'document/elements/create' ),
	commandEndEvent( 'document/elements/delete' ),
	commandEndEvent( 'document/elements/duplicate' ),
	commandEndEvent( 'document/elements/move' ),
	commandEndEvent( 'document/history/undo' ),
	commandEndEvent( 'document/history/redo' ),
];

export const PART_STRUCTURE_EVENTS = [
	...STRUCTURE_COMMAND_EVENTS,
	windowEvent( 'elementor/editor/element-rendered' ),
];
