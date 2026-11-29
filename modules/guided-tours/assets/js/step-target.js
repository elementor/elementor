const UNION_TARGET_CLASS = 'elementor-guided-tour-target';

export const removeUnionTargets = () => {
	document.querySelectorAll( `.${ UNION_TARGET_CLASS }` ).forEach( ( element ) => element.remove() );
};

const createUnionTarget = ( elements ) => {
	const rects = elements.map( ( element ) => element.getBoundingClientRect() );
	const left = Math.min( ...rects.map( ( rect ) => rect.left ) );
	const top = Math.min( ...rects.map( ( rect ) => rect.top ) );
	const right = Math.max( ...rects.map( ( rect ) => rect.right ) );
	const bottom = Math.max( ...rects.map( ( rect ) => rect.bottom ) );
	const target = document.createElement( 'div' );

	target.className = UNION_TARGET_CLASS;
	Object.assign( target.style, {
		position: 'absolute',
		pointerEvents: 'none',
		left: `${ left + window.scrollX }px`,
		top: `${ top + window.scrollY }px`,
		width: `${ right - left }px`,
		height: `${ bottom - top }px`,
	} );
	document.body.appendChild( target );

	return target;
};

const isVisible = ( element ) => {
	const rect = element.getBoundingClientRect();

	return rect.width > 0 && rect.height > 0;
};

const getVisibleElements = ( selector ) => Array.from( document.querySelectorAll( selector ) ).filter( isVisible );

export const resolveStepTarget = ( selector ) => {
	removeUnionTargets();

	const elements = getVisibleElements( selector );

	if ( elements.length <= 1 ) {
		return elements[ 0 ] ?? null;
	}

	return createUnionTarget( elements );
};

export const hasStepTarget = ( selector ) => getVisibleElements( selector ).length > 0;
