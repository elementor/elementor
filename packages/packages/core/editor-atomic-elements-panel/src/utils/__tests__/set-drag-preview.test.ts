import { setDragPreview } from '../set-drag-preview';

const PREVIEW_CLASS = 'drag-preview';

function createDragEvent( source: HTMLElement, setDragImage?: jest.Mock ) {
	return {
		currentTarget: source,
		clientX: 30,
		clientY: 45,
		dataTransfer: setDragImage ? { setDragImage } : null,
	} as unknown as React.DragEvent< HTMLElement >;
}

function createSource() {
	const source = document.createElement( 'button' );
	source.id = 'tile';
	source.textContent = 'Image';
	document.body.appendChild( source );

	jest.spyOn( source, 'getBoundingClientRect' ).mockReturnValue( {
		left: 10,
		top: 20,
		width: 80,
		height: 100,
	} as DOMRect );

	return source;
}

describe( 'setDragPreview', () => {
	beforeEach( () => {
		jest.useFakeTimers();
	} );

	afterEach( () => {
		jest.useRealTimers();
		document.body.innerHTML = '';
	} );

	it( 'should set a detached copy of the tile as the drag image, keeping the cursor offset', () => {
		// Arrange.
		const source = createSource();
		const setDragImage = jest.fn();

		// Act.
		setDragPreview( createDragEvent( source, setDragImage ), PREVIEW_CLASS );

		// Assert.
		const [ preview, offsetX, offsetY ] = setDragImage.mock.calls[ 0 ];
		expect( preview ).not.toBe( source );
		expect( preview ).toHaveClass( PREVIEW_CLASS );
		expect( preview ).toHaveTextContent( 'Image' );
		expect( preview ).toHaveAttribute( 'aria-hidden', 'true' );
		expect( preview ).not.toHaveAttribute( 'id' );
		expect( preview ).toHaveStyle( {
			position: 'fixed',
			top: '0px',
			left: '-10080px',
			width: '80px',
			height: '100px',
		} );
		expect( preview ).not.toHaveStyle( { zIndex: '-1' } );
		expect( preview.parentElement ).toBe( document.body );
		expect( offsetX ).toBe( 20 );
		expect( offsetY ).toBe( 25 );
	} );

	it( 'should remove the preview on the next tick and leave the tile untouched', () => {
		// Arrange.
		const source = createSource();
		const setDragImage = jest.fn();

		// Act.
		setDragPreview( createDragEvent( source, setDragImage ), PREVIEW_CLASS );
		jest.runAllTimers();

		// Assert.
		expect( document.querySelector( `.${ PREVIEW_CLASS }` ) ).toBeNull();
		expect( source ).not.toHaveClass( PREVIEW_CLASS );
		expect( source ).toBeInTheDocument();
	} );

	it( 'should do nothing when the browser does not support a custom drag image', () => {
		// Arrange.
		const source = createSource();

		// Act.
		setDragPreview( createDragEvent( source ), PREVIEW_CLASS );

		// Assert.
		expect( document.querySelector( `.${ PREVIEW_CLASS }` ) ).toBeNull();
	} );
} );
