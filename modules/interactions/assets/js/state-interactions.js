'use strict';

const DATA_SCRIPT_ID = 'elementor-interactions-data';
const SCOPE_ATTRIBUTE = 'data-e-state-scope';
const SELECTED_CLASS = 'e--selected';
const EVENT_PREFIX = 'e-state:';

const unwrap = ( prop ) => ( prop && 'object' === typeof prop && '$$type' in prop ) ? prop.value : prop;

const coerce = ( raw ) => {
	if ( 'true' === raw ) {
		return true;
	}

	if ( 'false' === raw ) {
		return false;
	}

	const asNumber = Number( raw );

	return '' !== raw && ! Number.isNaN( asNumber ) ? asNumber : raw;
};

export function parseStateItems( interactions ) {
	return ( interactions || [] ).reduce( ( items, interaction ) => {
		const payload = unwrap( interaction );
		const stateAction = unwrap( payload?.state_action );

		if ( ! stateAction ) {
			return items;
		}

		items.push( {
			trigger: unwrap( payload.trigger ) || 'load',
			action: unwrap( stateAction.action ),
			key: unwrap( stateAction.key ),
			value: unwrap( stateAction.value ),
		} );

		return items;
	}, [] );
}

export const state = {
	get( scope, key ) {
		return scope.__eState?.[ key ];
	},

	set( scope, key, value ) {
		scope.__eState = scope.__eState || {};

		if ( scope.__eState[ key ] === value ) {
			return;
		}

		scope.__eState[ key ] = value;

		scope.dispatchEvent( new CustomEvent( EVENT_PREFIX + key, {
			bubbles: true,
			detail: { key, value, scope },
		} ) );
	},

	subscribe( scope, key, callback ) {
		const listener = ( event ) => {
			if ( event.target === scope ) {
				callback( event.detail.value );
			}
		};

		scope.addEventListener( EVENT_PREFIX + key, listener );

		return () => scope.removeEventListener( EVENT_PREFIX + key, listener );
	},
};

const resolveScope = ( element ) => element.closest( `[${ SCOPE_ATTRIBUTE }]` ) || element;

const runAction = ( element, { action, key, value } ) => {
	const scope = resolveScope( element );

	if ( 'set' === action ) {
		state.set( scope, key, coerce( value ) );
	} else if ( 'step' === action ) {
		state.set( scope, key, ( Number( state.get( scope, key ) ) || 0 ) + ( Number( value ) || 0 ) );
	} else if ( 'toggle' === action ) {
		state.set( scope, key, ! state.get( scope, key ) );
	}
};

const bindElement = ( element, { key } ) => {
	const scope = resolveScope( element );
	const render = ( value ) => {
		element.textContent = undefined === value ? '' : String( value );
	};

	render( state.get( scope, key ) );
	state.subscribe( scope, key, render );
};

const reflectSelectedClass = ( element, { key } ) => {
	if ( 'selected' !== key ) {
		return;
	}

	state.subscribe( resolveScope( element ), key, ( value ) => {
		element.classList.toggle( SELECTED_CLASS, !! value );
	} );
};

const declareAll = ( entries ) => {
	entries.forEach( ( { element, items } ) => {
		items.filter( ( item ) => 'declare' === item.action ).forEach( ( item ) => {
			element.setAttribute( SCOPE_ATTRIBUTE, '' );
			state.set( element, item.key, coerce( item.value ) );
		} );
	} );
};

const wireAll = ( entries ) => {
	entries.forEach( ( { element, items } ) => {
		items.forEach( ( item ) => {
			if ( 'bind' === item.action ) {
				bindElement( element, item );
			} else if ( 'toggle' === item.action ) {
				reflectSelectedClass( element, item );
			}

			if ( 'click' === item.trigger && [ 'set', 'step', 'toggle' ].includes( item.action ) ) {
				element.addEventListener( 'click', () => runAction( element, item ) );
			}
		} );
	} );
};

export function initStateInteractions( root = document ) {
	const dataScript = root.getElementById( DATA_SCRIPT_ID );

	if ( ! dataScript ) {
		return;
	}

	const entries = JSON.parse( dataScript.textContent ).flatMap( ( { elementId, interactions } ) => {
		const items = parseStateItems( interactions );

		return items.length
			? Array.from( root.querySelectorAll( `[data-interaction-id="${ elementId }"]` ) ).map( ( element ) => ( { element, items } ) )
			: [];
	} );

	declareAll( entries );
	wireAll( entries );
}

if ( 'undefined' !== typeof window ) {
	window.elementorFrontendState = state;

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', () => initStateInteractions() );
	} else {
		initStateInteractions();
	}
}
