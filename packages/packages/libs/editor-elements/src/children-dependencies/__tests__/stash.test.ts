import { type V1ElementData } from '../../sync/types';
import { createChildrenStash } from '../stash';

describe( 'createChildrenStash', () => {
	beforeEach( () => {
		sessionStorage.clear();
	} );

	it( 'round-trips data via session storage', () => {
		// Arrange.
		const stash = createChildrenStash();
		const data = { elType: 'e-pagination', id: 'pag-1' } as V1ElementData;

		// Act.
		stash.save( 'parent-1', 'e-pagination', data );

		// Assert.
		expect( stash.get( 'parent-1', 'e-pagination' ) ).toEqual( data );
	} );

	it( 'returns undefined when nothing has been stashed for the key', () => {
		const stash = createChildrenStash();

		expect( stash.get( 'parent-1', 'e-pagination' ) ).toBeUndefined();
	} );

	it( 'clears one entry without affecting other keys', () => {
		// Arrange.
		const stash = createChildrenStash();
		stash.save( 'parent-1', 'e-pagination', { elType: 'e-pagination' } as V1ElementData );
		stash.save( 'parent-2', 'e-pagination', { elType: 'e-pagination' } as V1ElementData );

		// Act.
		stash.clear( 'parent-1', 'e-pagination' );

		// Assert.
		expect( stash.get( 'parent-1', 'e-pagination' ) ).toBeUndefined();
		expect( stash.get( 'parent-2', 'e-pagination' ) ).toBeDefined();
	} );

	it( 'clearAllForElement removes every child-type stash under a given parent', () => {
		// Arrange.
		const stash = createChildrenStash();
		stash.save( 'parent-1', 'e-pagination', { elType: 'e-pagination' } as V1ElementData );
		stash.save( 'parent-1', 'e-header', { elType: 'e-header' } as V1ElementData );
		stash.save( 'parent-2', 'e-pagination', { elType: 'e-pagination' } as V1ElementData );

		// Act.
		stash.clearAllForElement( 'parent-1' );

		// Assert.
		expect( stash.get( 'parent-1', 'e-pagination' ) ).toBeUndefined();
		expect( stash.get( 'parent-1', 'e-header' ) ).toBeUndefined();
		expect( stash.get( 'parent-2', 'e-pagination' ) ).toBeDefined();
	} );

	it( 'uses the children-deps key segment by default', () => {
		// Arrange.
		const stash = createChildrenStash();
		const data = { elType: 'e-pagination', id: 'pag-1' } as V1ElementData;

		// Act.
		stash.save( 'parent-1', 'e-pagination', data );

		// Assert.
		expect( sessionStorage.getItem( 'elementor/editor-state/parent-1/children-deps/e-pagination' ) ).not.toBeNull();
		expect( stash.get( 'parent-1', 'e-pagination' ) ).toEqual( data );
	} );

	it( 'stores custom key segment entries under the segment path', () => {
		// Arrange.
		const partsStash = createChildrenStash( 'widget-parts' );
		const partData = { elType: 'widget', widgetType: 'e-paragraph', id: 'badge-1', part: 'badge' } as V1ElementData;

		// Act.
		partsStash.save( 'parent-1', 'badge', partData );

		// Assert.
		expect( sessionStorage.getItem( 'elementor/editor-state/parent-1/widget-parts/badge' ) ).not.toBeNull();
		expect( partsStash.get( 'parent-1', 'badge' ) ).toEqual( partData );
	} );

	it( 'isolates entries under a custom key segment without affecting other segments', () => {
		// Arrange.
		const depsStash = createChildrenStash();
		const partsStash = createChildrenStash( 'widget-parts' );
		const depData = { elType: 'e-pagination', id: 'pag-1' } as V1ElementData;
		const partData = { elType: 'widget', widgetType: 'e-paragraph', id: 'badge-1', part: 'badge' } as V1ElementData;

		// Act.
		depsStash.save( 'parent-1', 'e-pagination', depData );
		partsStash.save( 'parent-1', 'badge', partData );
		partsStash.clearAllForElement( 'parent-1' );

		// Assert.
		expect( sessionStorage.getItem( 'elementor/editor-state/parent-1/children-deps/e-pagination' ) ).not.toBeNull();
		expect( sessionStorage.getItem( 'elementor/editor-state/parent-1/widget-parts/badge' ) ).toBeNull();
		expect( depsStash.get( 'parent-1', 'e-pagination' ) ).toEqual( depData );
		expect( partsStash.get( 'parent-1', 'badge' ) ).toBeUndefined();
	} );
} );
