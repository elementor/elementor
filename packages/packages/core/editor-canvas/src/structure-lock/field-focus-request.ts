import { type ElementID } from '@elementor/editor-elements';

export type FieldFocusRequest = {
	ownerId: ElementID;
	targetId: ElementID;
};

type FieldFocusHandler = ( request: FieldFocusRequest ) => void;

let handler: FieldFocusHandler | null = null;

export function registerFieldFocusHandler( fieldFocusHandler: FieldFocusHandler | null ) {
	handler = fieldFocusHandler;
}

export function requestFieldFocus( request: FieldFocusRequest ) {
	handler?.( request );
}
