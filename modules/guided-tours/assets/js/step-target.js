const UNION_TARGET_CLASS = 'elementor-guided-tour-target';

const unionTargets = new Map();

export const removeUnionTargets = () => {
	unionTargets.forEach( ( target ) => target.remove() );
	unionTargets.clear();
};

const getUnionRect = ( elements ) => {
	const rects = elements.map( ( element ) => element.getBoundingClientRect() );
	const left = Math.min( ...rects.map( ( rect ) => rect.left ) );
	const top = Math.min( ...rects.map( ( rect ) => rect.top ) );
	const right = Math.max( ...rects.map( ( rect ) => rect.right ) );
	const bottom = Math.max( ...rects.map( ( rect ) => rect.bottom ) );

	return { left, top, width: right - left, height: bottom - top };
};

const isInFixedContainer = ( element ) => {
	for ( let current = element; current; current = current.parentElement ) {
		if ( 'fixed' === window.getComputedStyle( current ).position ) {
			return true;
		}
	}

	return false;
};

const getUnionTarget = ( selector, elements ) => {
	let target = unionTargets.get( selector );

	if ( ! target?.isConnected ) {
		target = document.createElement( 'div' );
		target.className = UNION_TARGET_CLASS;
		document.body.appendChild( target );
		unionTargets.set( selector, target );
	}

	const { left, top, width, height } = getUnionRect( elements );
	const isFixed = elements.some( isInFixedContainer );

	Object.assign( target.style, {
		position: isFixed ? 'fixed' : 'absolute',
		pointerEvents: 'none',
		left: `${ isFixed ? left : left + window.scrollX }px`,
		top: `${ isFixed ? top : top + window.scrollY }px`,
		width: `${ width }px`,
		height: `${ height }px`,
	} );

	return target;
};

const isVisible = ( element ) => {
	const rect = element.getBoundingClientRect();

	return rect.width > 0 && rect.height > 0;
};

const getVisibleElements = ( selector ) => Array.from( document.querySelectorAll( selector ) ).filter( isVisible );

export const resolveStepTarget = ( selector ) => {
	const elements = getVisibleElements( selector );

	if ( elements.length <= 1 ) {
		return elements[ 0 ] ?? null;
	}

	return getUnionTarget( selector, elements );
};

export const hasStepTarget = ( selector ) => getVisibleElements( selector ).length > 0;

/**
 * The region an element controls (`aria-controls`), when it is open on screen and not the element itself or
 * driver.js's own popover. A section header with its open body, a tab with its visible tab panel.
 *
 * @param {Element|null} element
 * @param {string|null}  controlsId The element's original `aria-controls`, for while driver.js has replaced it.
 * @return {Element|null}
 */
export const getOpenControlledRegion = ( element, controlsId = null ) => {
	const own = element?.getAttribute?.( 'aria-controls' );
	const id = own && 'driver-popover-content' !== own ? own : controlsId;

	if ( ! id || 'driver-popover-content' === id ) {
		return null;
	}

	const region = document.getElementById( id );

	if ( ! region || ! isVisible( region ) || region === element || region.contains( element ) || element.contains( region ) ) {
		return null;
	}

	return region;
};

/**
 * One box around several elements, keyed so the same step reuses its box.
 *
 * @param {string}    key
 * @param {Element[]} elements
 * @return {Element}
 */
export const getUnionTargetFor = ( key, elements ) => {
	const visible = elements.filter( ( element ) => element && isVisible( element ) );

	if ( visible.length <= 1 ) {
		return visible[ 0 ] ?? null;
	}

	return getUnionTarget( `generated:${ key }`, visible );
};
