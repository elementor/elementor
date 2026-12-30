import { registerBySelector, unregisterBySelector } from './handlers-registry';

export const WIDGET_EVENT_NAME = 'elementor/widget/event';

const HANDLER_ATTRIBUTE = 'data-e-handler';
const PART_ATTRIBUTE = 'data-e-part';

export const MAX_EVENT_WAIT_MS = 3000;

export type WidgetEventDetail = {
	name: string;
	widget: Element;
	detail: Record< string, unknown >;
	signal: AbortSignal;
	waitUntil: ( promise: Promise< unknown > ) => void;
};

type FireEventOptions = {
	signal?: AbortSignal;
};

type WidgetHandlerParams = {
	element: Element;
	settings: Record< string, unknown >;
	signal: AbortSignal;
	getParts: ( name: string ) => Element[];
	fireEvent: (
		part: Element,
		name: string,
		detail?: Record< string, unknown >,
		options?: FireEventOptions
	) => Promise< void >;
};

export type WidgetHandler = ( params: WidgetHandlerParams ) => ( () => void ) | undefined;

export const registerWidgetHandler = ( widgetId: string, callback: WidgetHandler ) => {
	registerBySelector( {
		id: widgetId,
		selector: getWidgetSelector( widgetId ),
		callback: ( { element, settings, signal } ) =>
			callback( {
				element,
				settings,
				signal,
				getParts: ( name ) => getWidgetParts( element, name ),
				fireEvent: ( part, name, detail = {}, options = {} ) =>
					fireWidgetEvent( part, {
						name,
						detail,
						widget: element,
						signal: options.signal ? AbortSignal.any( [ signal, options.signal ] ) : signal,
					} ),
			} ),
	} );
};

export const unregisterWidgetHandler = ( widgetId: string ) => {
	unregisterBySelector( { selector: getWidgetSelector( widgetId ), id: widgetId } );
};

const getWidgetSelector = ( widgetId: string ) => `[${ HANDLER_ATTRIBUTE }="${ widgetId }"]`;

// A widget nested in a slot has its own parts, possibly with the same names.
const getWidgetParts = ( widget: Element, name: string ) =>
	[ widget, ...widget.querySelectorAll( `[${ PART_ATTRIBUTE }]` ) ].filter(
		( part ) =>
			part.getAttribute( PART_ATTRIBUTE ) === name && part.closest( `[${ HANDLER_ATTRIBUTE }]` ) === widget
	);

const fireWidgetEvent = ( part: Element, eventDetail: Omit< WidgetEventDetail, 'waitUntil' > ): Promise< void > => {
	if ( eventDetail.signal.aborted ) {
		return Promise.resolve();
	}

	const pending: Promise< unknown >[] = [];
	let isDelivered = false;

	const waitUntil = ( promise: Promise< unknown > ) => {
		if ( isDelivered ) {
			throw new DOMException( 'waitUntil() must be called while the event is delivered.', 'InvalidStateError' );
		}

		pending.push( promise );
	};

	part.dispatchEvent(
		new CustomEvent< WidgetEventDetail >( WIDGET_EVENT_NAME, {
			bubbles: true,
			detail: { ...eventDetail, waitUntil },
		} )
	);
	isDelivered = true;

	return pending.length ? waitForAll( pending, eventDetail.signal ) : Promise.resolve();
};

const waitForAll = ( pending: Promise< unknown >[], signal: AbortSignal ): Promise< void > =>
	new Promise( ( resolve ) => {
		const finish = () => {
			clearTimeout( timeout );
			signal.removeEventListener( 'abort', finish );
			resolve();
		};

		const timeout = setTimeout( finish, MAX_EVENT_WAIT_MS );

		if ( signal.aborted ) {
			finish();
			return;
		}

		signal.addEventListener( 'abort', finish );
		Promise.allSettled( pending ).then( finish );
	} );
