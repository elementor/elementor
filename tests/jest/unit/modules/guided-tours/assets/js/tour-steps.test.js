import { getPageSteps, getPreviousScreenTarget } from 'elementor/modules/guided-tours/assets/js/tour-steps';

const STEPS = [
	{ id: 'a' },
	{ id: 'b', url: 'page-one.php', next_url: 'page-two.php' },
	{ id: 'c', url: 'page-two.php' },
	{ id: 'd', next_url: 'page-three.php' },
	{ id: 'e', url: 'page-three.php' },
];

describe( 'tour steps', () => {
	it( 'groups the steps of a page by the next_url boundaries', () => {
		// Act.
		const ids = ( stepId ) => getPageSteps( STEPS, stepId ).map( ( step ) => step.id );

		// Assert.
		expect( ids( 'a' ) ).toEqual( [ 'a', 'b' ] );
		expect( ids( 'b' ) ).toEqual( [ 'a', 'b' ] );
		expect( ids( 'd' ) ).toEqual( [ 'c', 'd' ] );
		expect( ids( 'e' ) ).toEqual( [ 'e' ] );
	} );

	it( 'returns no steps for an unknown step id', () => {
		// Act.
		const result = getPageSteps( STEPS, 'unknown' );

		// Assert.
		expect( result ).toEqual( [] );
	} );

	it( 'finds the previous page target only across a next_url boundary', () => {
		// Act.
		const withinPage = getPreviousScreenTarget( { steps: STEPS }, 'b' );
		const acrossPages = getPreviousScreenTarget( { steps: STEPS }, 'c' );

		// Assert.
		expect( withinPage ).toBeNull();
		expect( acrossPages ).toEqual( { stepId: 'b', url: 'page-one.php' } );
	} );
} );
