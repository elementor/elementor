'use strict';

import * as motionEngine from './motion-engine.js';

const DATA_SCRIPT_ID = 'elementor-interactions-data';
const SCOPE_ATTRIBUTE = 'data-e-state-scope';
const SELECTED_CLASS = 'e--selected';
const EVENT_PREFIX = 'e-state:';
const DISABLED_CLASS = 'e--disabled';
const PULSE_SCALE = 1.15;
const PULSE_SECONDS = 0.3;
const PHASE_ORDER = { declare: 0, compute: 1, compare: 1 };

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
			min: unwrap( stateAction.min ),
			max: unwrap( stateAction.max ),
			state: unwrap( stateAction.state ),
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

const elementId = ( element ) => element.getAttribute( 'data-interaction-id' );

const numeric = ( value ) => {
	if ( value && 'object' === typeof value ) {
		return Object.values( value ).reduce( ( sum, entry ) => sum + ( Number( entry ) || 0 ), 0 );
	}

	return Number( value ) || 0;
};

const operandValue = ( scope, token ) => {
	return Number.isNaN( Number( token ) ) ? numeric( state.get( scope, token ) ) : Number( token );
};

const referencedKeys = ( expression ) => expression.split( /[^a-zA-Z0-9_]+/ ).filter( ( token ) => token && Number.isNaN( Number( token ) ) );

const evaluateArithmetic = ( scope, expression ) => {
	const sumTerms = ( terms ) => terms.reduce( ( sum, term ) => sum + term, 0 );
	const terms = expression.replace( /\s+/g, '' ).replace( /-/g, '+-' ).split( '+' ).filter( Boolean ).map( ( term ) => {
		const negative = term.startsWith( '-' );
		const product = ( negative ? term.slice( 1 ) : term ).split( '*' ).reduce( ( acc, token ) => acc * operandValue( scope, token ), 1 );

		return negative ? -product : product;
	} );

	return sumTerms( terms );
};

const COMPARATORS = {
	'>=': ( a, b ) => a >= b,
	'<=': ( a, b ) => a <= b,
	'>': ( a, b ) => a > b,
	'<': ( a, b ) => a < b,
};

const evaluateComparison = ( scope, expression ) => {
	const [ operator ] = Object.keys( COMPARATORS ).filter( ( candidate ) => expression.includes( candidate ) );
	const [ left, right ] = expression.split( operator );

	return COMPARATORS[ operator ]( evaluateArithmetic( scope, left ), evaluateArithmetic( scope, right ) );
};

const declare = ( element, item ) => {
	element.setAttribute( SCOPE_ATTRIBUTE, '' );
	element.__eDefaults = { ...element.__eDefaults, [ item.key ]: coerce( item.value ) };
	state.set( element, item.key, coerce( item.value ) );
};

const reset = ( element ) => {
	const scope = resolveScope( element );

	Object.entries( scope.__eDefaults || {} ).forEach( ( [ key, value ] ) => state.set( scope, key, value ) );
	Object.keys( scope.__eState || {} ).filter( ( key ) => ! ( key in ( scope.__eDefaults || {} ) ) && isSelection( scope, key ) )
		.forEach( ( key ) => state.set( scope, key, {} ) );
};

const isSelection = ( scope, key ) => {
	const value = state.get( scope, key );

	return value && 'object' === typeof value;
};

const withinBounds = ( next, { min, max } ) => {
	return ( undefined === min || '' === min || next >= Number( min ) ) && ( undefined === max || '' === max || next <= Number( max ) );
};

const stepAllowed = ( scope, { key, value, min, max } ) => withinBounds( numeric( state.get( scope, key ) ) + numeric( value ), { min, max } );

const parentId = ( element ) => element.parentElement?.closest( '[data-interaction-id]' )?.getAttribute( 'data-interaction-id' );

const listedTokens = ( value ) => String( value ?? '' ).split( ',' ).map( ( token ) => token.trim() ).filter( Boolean );

const matchesListed = ( current, value, element ) => {
	const tokens = listedTokens( value ).map( ( token ) => '@parent' === token ? parentId( element ) : token );

	if ( current && 'object' === typeof current ) {
		return tokens.some( ( token ) => token in current );
	}

	return tokens.includes( String( current ) );
};

const runAction = ( element, item ) => {
	const scope = resolveScope( element );
	const { action, key, value } = item;

	if ( 'set' === action ) {
		state.set( scope, key, coerce( value ) );
	} else if ( 'step' === action && stepAllowed( scope, item ) ) {
		state.set( scope, key, numeric( state.get( scope, key ) ) + numeric( value ) );
	} else if ( 'toggle' === action ) {
		state.set( scope, key, ! state.get( scope, key ) );
	} else if ( 'pick' === action ) {
		const picked = { ...( state.get( scope, key ) || {} ) };
		const id = elementId( element );

		if ( id in picked ) {
			delete picked[ id ];
		} else {
			picked[ id ] = numeric( value );
		}

		state.set( scope, key, picked );
	} else if ( 'fill' === action ) {
		const ids = '*' === value ? ( scope.__ePickIds?.[ key ] || [] ) : listedTokens( value );

		state.set( scope, key, Object.fromEntries( ids.map( ( id ) => [ id, 1 ] ) ) );
	} else if ( 'reset' === action ) {
		reset( element );
	}
};

const track = ( scope, expression, callback ) => {
	callback();
	referencedKeys( expression ).forEach( ( key ) => state.subscribe( scope, key, callback ) );
};

const bindCompute = ( element, { key, value } ) => {
	const scope = resolveScope( element );

	track( scope, value, () => state.set( scope, key, evaluateArithmetic( scope, value ) ) );
};

const bindCompare = ( element, { key, value } ) => {
	const scope = resolveScope( element );

	track( scope, value, () => state.set( scope, key, evaluateComparison( scope, value ) ) );
};

const reflectClass = ( element, scope, key, className, isOn ) => {
	const apply = ( value ) => element.classList.toggle( className, isOn( value ) );

	apply( state.get( scope, key ) );
	state.subscribe( scope, key, apply );
};

const pulse = ( element ) => {
	motionEngine.whenReady( () => {
		if ( motionEngine.isAvailable( 'animate' ) ) {
			motionEngine.animate( element, { scale: [ PULSE_SCALE, 1 ] }, { duration: PULSE_SECONDS } );
		}
	} );
};

const bindElement = ( element, { key } ) => {
	const scope = resolveScope( element );
	const render = ( value ) => {
		element.textContent = undefined === value ? '' : String( value );
	};

	render( state.get( scope, key ) );
	state.subscribe( scope, key, ( value ) => {
		render( value );
		pulse( element );
	} );
};

const reflectItemState = ( element, item ) => {
	const scope = resolveScope( element );
	const { action, key } = item;

	if ( 'pick' === action ) {
		scope.__ePickIds = { ...scope.__ePickIds, [ key ]: [ ...( scope.__ePickIds?.[ key ] || [] ), elementId( element ) ] };
		reflectClass( element, scope, key, item.state || SELECTED_CLASS, ( picked ) => elementId( element ) in ( picked || {} ) );
	} else if ( 'toggle' === action && 'selected' === key ) {
		reflectClass( element, scope, key, item.state || SELECTED_CLASS, Boolean );
	} else if ( 'set' === action && item.state ) {
		reflectClass( element, scope, key, item.state, ( current ) => String( current ) === String( item.value ) );
	} else if ( 'show_if' === action ) {
		const toggleVisibility = ( current ) => {
			element.style.display = matchesListed( current, item.value, element ) ? '' : 'none';
		};

		toggleVisibility( state.get( scope, key ) );
		state.subscribe( scope, key, toggleVisibility );
	} else if ( 'compare' === action && item.state ) {
		reflectClass( element, scope, key, item.state, Boolean );
	} else if ( 'step' === action && ( item.min || item.max ) ) {
		reflectClass( element, scope, key, item.state || DISABLED_CLASS, () => ! stepAllowed( scope, item ) );
	}
};

const wireItem = ( element, item ) => {
	if ( 'compute' === item.action ) {
		bindCompute( element, item );
	} else if ( 'compare' === item.action ) {
		bindCompare( element, item );
		reflectItemState( element, item );
	}
};

const attachItem = ( element, item ) => {
	if ( 'bind' === item.action ) {
		bindElement( element, item );
	} else {
		reflectItemState( element, item );
	}

	if ( 'click' === item.trigger && [ 'set', 'step', 'toggle', 'pick', 'reset', 'fill' ].includes( item.action ) ) {
		element.addEventListener( 'click', () => runAction( element, item ) );
	}
};

const forEachItem = ( entries, phase, callback ) => {
	entries.forEach( ( { element, items } ) => {
		items.filter( ( item ) => ( PHASE_ORDER[ item.action ] ?? 2 ) === phase ).forEach( ( item ) => callback( element, item ) );
	} );
};

export function initStateInteractions( root = document ) {
	const dataScript = root.getElementById( DATA_SCRIPT_ID );

	if ( ! dataScript ) {
		return;
	}

	const entries = JSON.parse( dataScript.textContent ).flatMap( ( { elementId: id, interactions } ) => {
		const items = parseStateItems( interactions );

		return items.length
			? Array.from( root.querySelectorAll( `[data-interaction-id="${ id }"]` ) ).map( ( element ) => ( { element, items } ) )
			: [];
	} );

	forEachItem( entries, 0, declare );
	forEachItem( entries, 1, wireItem );
	forEachItem( entries, 2, attachItem );
}

if ( 'undefined' !== typeof window ) {
	window.elementorFrontendState = state;

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', () => initStateInteractions() );
	} else {
		initStateInteractions();
	}
}
