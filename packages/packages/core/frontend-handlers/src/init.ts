import {
	isElementRunning,
	type LifecycleEventParams,
	onElementDestroy,
	onElementMove,
	onElementRender,
} from './lifecycle-events';

const ATOMIC_SELECTOR = '[data-e-type]';

let domMutationObserverStarted = false;
const pendingAddedNodes = new Set< Node >();
const pendingRemovedNodes = new Set< Node >();
let pendingMutationsRafId = 0;

export function init() {
	window.addEventListener( 'elementor/element/render', ( _event ) => {
		const event = _event as CustomEvent< { id: string; type: string; element: Element } >;
		const { id, type, element } = event.detail;

		onElementRender( { element, elementType: type, elementId: id } );
	} );

	window.addEventListener( 'elementor/element/destroy', ( _event ) => {
		const event = _event as CustomEvent< { id: string; type: string; element: Element } >;
		const { id, type, element } = event.detail;

		onElementDestroy( { elementType: type, elementId: id, element } );
	} );

	const bootDomHandlers = () => {
		scanDocumentForAtomicElements();
		startObservingDomForNewAtomicElements();
	};

	document.addEventListener( 'DOMContentLoaded', bootDomHandlers );

	if ( 'loading' !== document.readyState ) {
		bootDomHandlers();
	}
}

function runLifecycle( atom: HTMLElement, callback: ( params: LifecycleEventParams ) => void ) {
	const { eType, id } = atom.dataset;

	if ( ! eType || ! id ) {
		return;
	}

	callback( { element: atom, elementType: eType, elementId: id } );
}

function collectAtomicElementsInSubtree( root: Element ): HTMLElement[] {
	const found: HTMLElement[] = [];

	if ( root.matches( ATOMIC_SELECTOR ) ) {
		found.push( root as HTMLElement );
	}

	root.querySelectorAll( ATOMIC_SELECTOR ).forEach( ( el ) => {
		found.push( el as HTMLElement );
	} );

	return found;
}

function scanDocumentForAtomicElements() {
	document
		.querySelectorAll< HTMLElement >( ATOMIC_SELECTOR )
		.forEach( ( atom ) => runLifecycle( atom, onElementRender ) );
}

function startObservingDomForNewAtomicElements() {
	if ( domMutationObserverStarted || 'undefined' === typeof MutationObserver ) {
		return;
	}

	domMutationObserverStarted = true;

	const observer = new MutationObserver( ( mutations ) => {
		for ( const mutation of mutations ) {
			mutation.addedNodes.forEach( ( node ) => {
				pendingAddedNodes.add( node );
			} );

			mutation.removedNodes.forEach( ( node ) => {
				pendingRemovedNodes.add( node );
			} );
		}

		queueProcessPendingMutationNodes();
	} );

	observer.observe( document.documentElement, {
		childList: true,
		subtree: true,
	} );
}

function queueProcessPendingMutationNodes() {
	if ( pendingMutationsRafId || ( ! pendingAddedNodes.size && ! pendingRemovedNodes.size ) ) {
		return;
	}

	pendingMutationsRafId = requestAnimationFrame( () => {
		pendingMutationsRafId = 0;

		const added = takeAtomicElements( pendingAddedNodes );
		const removed = takeAtomicElements( pendingRemovedNodes );

		removed.forEach( ( atom ) => {
			if ( ! atom.isConnected && isElementRunning( atom ) ) {
				runLifecycle( atom, onElementDestroy );
			}
		} );

		added.forEach( ( atom ) => {
			if ( ! atom.isConnected ) {
				return;
			}

			// A first insertion always renders, also when the element is running: the editor can render an element
			// before its children exist, and some handlers need them to start.
			const isMove = removed.has( atom ) && isElementRunning( atom );

			runLifecycle( atom, isMove ? onElementMove : onElementRender );
		} );
	} );
}

function takeAtomicElements( pendingNodes: Set< Node > ): Set< HTMLElement > {
	const atoms = new Set< HTMLElement >();

	pendingNodes.forEach( ( node ) => {
		if ( Node.ELEMENT_NODE === node.nodeType ) {
			collectAtomicElementsInSubtree( node as Element ).forEach( ( atom ) => atoms.add( atom ) );
		}
	} );

	pendingNodes.clear();

	return atoms;
}
