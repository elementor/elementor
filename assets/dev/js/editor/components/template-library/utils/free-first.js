/**
 * Free-first ordering for remote library templates.
 *
 * Free templates (not Pro / not locked) are listed before Pro ones. Whatever
 * sort the user picks (new, trend, popular, name...) is applied within each group,
 * so the groups never mix.
 */

const ACCESS_TIER_FREE = 'free';

export function isFreeTemplate( model ) {
	const accessTier = model.get( 'accessTier' );

	if ( undefined !== accessTier && null !== accessTier ) {
		return ACCESS_TIER_FREE === accessTier;
	}

	return ! model.get( 'isPro' );
}

function toPairwiseComparator( comparator ) {
	if ( 'function' === typeof comparator && comparator.length >= 2 ) {
		return comparator;
	}

	const getValue = 'function' === typeof comparator
		? comparator
		: ( model ) => model.get( comparator );

	return ( left, right ) => {
		const l = getValue( left ),
			r = getValue( right );

		if ( l < r ) {
			return -1;
		}

		if ( l > r ) {
			return 1;
		}

		return 0;
	};
}

/**
 * Wrap a Backbone comparator (attribute name, 1-arg or 2-arg function) so that
 * free templates always come before Pro ones, keeping the given order inside each group.
 *
 * @param {string|Function} [comparator] The order to keep within each group. Omitted: keep the current order.
 * @return {Function} A 2-arg comparator.
 */
export function freeFirstComparator( comparator ) {
	const inner = comparator ? toPairwiseComparator( comparator ) : () => 0;

	return ( left, right ) => {
		const groupDiff = Number( ! isFreeTemplate( left ) ) - Number( ! isFreeTemplate( right ) );

		return groupDiff || inner( left, right );
	};
}

/**
 * Stable free-first ordering of an array of template models.
 *
 * @param {Array} models
 * @return {Array}
 */
export function sortFreeFirst( models ) {
	return [
		...models.filter( isFreeTemplate ),
		...models.filter( ( model ) => ! isFreeTemplate( model ) ),
	];
}
