import { elementSelectorHandlers, elementTypeHandlers } from './handlers-registry';

type UnmountEntry = {
	controller: AbortController;
	manualUnmount: ( () => void )[];
};

const unmountCallbacks = new WeakMap< Element, UnmountEntry >();

const ELEMENT_RENDERED_EVENT_NAME = 'elementor/element/rendered';
const ELEMENT_DESTROYED_EVENT_NAME = 'elementor/element/destroyed';

export type LifecycleEventParams = {
	element: Element;
	elementType: string;
	elementId: string;
};

// One broken handler must not stop the handlers after it.
const runSafely = < TResult >( callback: () => TResult ): TResult | undefined => {
	try {
		return callback();
	} catch ( error ) {
		// eslint-disable-next-line no-console
		console.error( error );

		return undefined;
	}
};

const parseSettings = ( element: Element ) => {
	const settings = element.getAttribute( 'data-e-settings' );

	return settings ? JSON.parse( settings ) : {};
};

const dispatchRenderedEvent = ( params: LifecycleEventParams ) => {
	params.element.dispatchEvent(
		new CustomEvent( ELEMENT_RENDERED_EVENT_NAME, {
			bubbles: true,
			detail: params,
		} )
	);
};

const dispatchDestroyedEvent = ( params: LifecycleEventParams ) => {
	params.element.dispatchEvent(
		new CustomEvent( ELEMENT_DESTROYED_EVENT_NAME, {
			bubbles: true,
			detail: params,
		} )
	);
};

export const onElementRender = ( { element, elementType, elementId }: LifecycleEventParams ) => {
	cleanupOnUnmount( element );

	const controller = new AbortController();
	const manualUnmount: ( () => void )[] = [];

	unmountCallbacks.set( element, { controller, manualUnmount } );

	const startSelectorHandlers = () => {
		if ( controller.signal.aborted ) {
			return;
		}

		onElementSelectorRender( { element, controller, manualUnmount } );
		dispatchRenderedEvent( { element, elementType, elementId } );
	};

	// When the rendered event is dispatched, the element is not yet connected to the DOM (marionette view case)
	if ( ! element.isConnected ) {
		requestAnimationFrame( startSelectorHandlers );
	} else {
		startSelectorHandlers();
	}

	Array.from( elementTypeHandlers.get( elementType )?.values() ?? [] ).forEach( ( handler ) => {
		const listenToChildren = ( elementTypes: string[] ) => ( {
			render: ( callback: ( event: Event ) => void ) => {
				const listener = ( event: Event ) => {
					const { elementType: childType } = ( event as CustomEvent ).detail;

					if ( ! elementTypes.includes( childType ) ) {
						return;
					}

					callback( event );
				};

				element.addEventListener( ELEMENT_RENDERED_EVENT_NAME, listener, { signal: controller.signal } );
				element.addEventListener( ELEMENT_DESTROYED_EVENT_NAME, listener, { signal: controller.signal } );
			},
		} );

		const unmount = runSafely( () =>
			handler( {
				element,
				signal: controller.signal,
				settings: parseSettings( element ),
				listenToChildren,
			} )
		);

		if ( typeof unmount === 'function' ) {
			manualUnmount.push( unmount );
		}
	} );
};

export const onElementSelectorRender = ( {
	element,
	controller,
	manualUnmount,
}: UnmountEntry & {
	element: Element;
} ) => {
	Array.from( elementSelectorHandlers.entries() ?? [] ).forEach( ( [ selector, handlers ] ) => {
		if ( ! element.matches( selector ) ) {
			return;
		}

		Array.from( handlers.values() ?? [] ).forEach( ( handler ) => {
			const unmount = runSafely( () =>
				handler( {
					element,
					signal: controller.signal,
					settings: parseSettings( element ),
				} )
			);

			if ( typeof unmount === 'function' ) {
				manualUnmount.push( unmount );
			}
		} );
	} );
};

export const onElementMove = dispatchRenderedEvent;

export const isElementRunning = ( element: Element ) => unmountCallbacks.has( element );

export const onElementDestroy = ( {
	elementType,
	elementId,
	element,
}: {
	elementType: string;
	elementId: string;
	element?: Element;
} ) => {
	if ( ! element ) {
		return;
	}

	cleanupOnUnmount( element );

	dispatchDestroyedEvent( { element, elementType, elementId } );
};

const cleanupOnUnmount = ( element: Element ) => {
	const entry = unmountCallbacks.get( element );

	if ( entry ) {
		entry.controller.abort();
		entry.manualUnmount.forEach( ( callback ) => runSafely( callback ) );
		unmountCallbacks.delete( element );
	}
};
