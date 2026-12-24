import { freeFirstComparator, isFreeTemplate, sortFreeFirst } from 'elementor-templates/utils/free-first';

const model = ( attributes ) => ( {
	attributes,
	get: ( key ) => attributes[ key ],
} );

const ids = ( models ) => models.map( ( item ) => item.get( 'template_id' ) );

describe( 'template-library/utils/free-first', () => {
	const freeA = model( { template_id: 'free-a', title: 'Zebra', accessTier: 'free', isPro: false, trendIndex: 10 } );
	const freeB = model( { template_id: 'free-b', title: 'Apple', accessTier: 'free', isPro: false, trendIndex: 50 } );
	const proA = model( { template_id: 'pro-a', title: 'Mango', accessTier: 'essential', isPro: true, trendIndex: 90 } );
	const proB = model( { template_id: 'pro-b', title: 'Banana', accessTier: 'essential-oct2023', isPro: true, trendIndex: 20 } );

	describe( 'isFreeTemplate', () => {
		it( 'uses the access tier when present', () => {
			expect( isFreeTemplate( freeA ) ).toBe( true );
			expect( isFreeTemplate( proA ) ).toBe( false );
			expect( isFreeTemplate( model( { accessTier: 'essential', isPro: false } ) ) ).toBe( false );
		} );

		it( 'falls back to isPro when there is no access tier', () => {
			expect( isFreeTemplate( model( { isPro: false } ) ) ).toBe( true );
			expect( isFreeTemplate( model( { isPro: true } ) ) ).toBe( false );
			expect( isFreeTemplate( model( {} ) ) ).toBe( true );
		} );
	} );

	describe( 'sortFreeFirst', () => {
		it( 'moves free templates first and keeps the order within each group', () => {
			expect( ids( sortFreeFirst( [ proA, freeA, proB, freeB ] ) ) ).toEqual( [ 'free-a', 'free-b', 'pro-a', 'pro-b' ] );
		} );
	} );

	describe( 'freeFirstComparator', () => {
		it( 'keeps the current order within each group when no comparator is given', () => {
			const sorted = [ proA, freeA, proB, freeB ].sort( freeFirstComparator() );

			expect( ids( sorted ) ).toEqual( [ 'free-a', 'free-b', 'pro-a', 'pro-b' ] );
		} );

		it( 'applies an attribute-name comparator within each group', () => {
			const sorted = [ proA, freeA, proB, freeB ].sort( freeFirstComparator( 'title' ) );

			expect( ids( sorted ) ).toEqual( [ 'free-b', 'free-a', 'pro-b', 'pro-a' ] );
		} );

		it( 'applies a single-argument (sortBy style) comparator within each group', () => {
			const byTrend = ( item ) => -item.get( 'trendIndex' );

			const sorted = [ freeA, proB, freeB, proA ].sort( freeFirstComparator( byTrend ) );

			expect( ids( sorted ) ).toEqual( [ 'free-b', 'free-a', 'pro-a', 'pro-b' ] );
		} );

		it( 'applies a two-argument comparator within each group', () => {
			const reversedTitle = ( left, right ) => right.get( 'title' ).localeCompare( left.get( 'title' ) );

			const sorted = [ freeB, proB, freeA, proA ].sort( freeFirstComparator( reversedTitle ) );

			expect( ids( sorted ) ).toEqual( [ 'free-a', 'free-b', 'pro-a', 'pro-b' ] );
		} );
	} );
} );
