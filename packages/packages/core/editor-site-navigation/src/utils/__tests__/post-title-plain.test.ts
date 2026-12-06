import { getPostTitlePlain } from '../post-title-plain';

describe( 'post-title-plain', () => {
	it( 'should decode HTML entities in titles', () => {
		expect( getPostTitlePlain( 'Tom &amp; Jerry' ) ).toBe( 'Tom & Jerry' );
	} );
} );
