import { addIndicationBadges } from '../badges';
import { createNavigatorAdapter } from '../legacy/navigator-adapter';
import { type LegacyLayout, type LegacyModel, type LegacyView } from '../legacy/types';
import { createModel } from './test-helpers';

jest.mock( '../badges', () => ( { addIndicationBadges: jest.fn() } ) );

const createRow = ( model: LegacyModel, children: LegacyView[] = [] ) => {
	const el = document.createElement( 'div' );

	el.className = 'elementor-navigator__element';
	el.innerHTML = `<div class="elementor-navigator__item" data-locked="false">
		<div class="elementor-navigator__element__list-toggle"></div>
		<div class="elementor-navigator__element__toggle"></div>
	</div><div class="elementor-navigator__elements"></div>`;

	return {
		el,
		model,
		toggleList: jest.fn(),
		children: { each: ( cb: ( c: LegacyView ) => void ) => children.forEach( cb ) },
	};
};

const setup = () => {
	const nested = createRow( createModel( { id: 'nested' } ) );
	const parent = createRow( createModel( { id: 'parent' } ), [ nested ] );
	const plain = createRow( createModel( { id: 'plain' } ) );
	const root = {
		el: document.createElement( 'div' ),
		model: createModel( { id: 'document', elType: '' } ),
		children: { each: ( cb: ( c: LegacyView ) => void ) => [ parent, plain ].forEach( cb ) },
	};
	const el = document.createElement( 'div' );

	el.innerHTML = `<div id="elementor-navigator" >
		<div id="elementor-navigator__header"><button id="elementor-navigator__toggle-all"></button><button id="elementor-navigator__close"></button></div>
		<div id="elementor-navigator__elements"></div>
	</div>`;
	document.body.append( el );

	const layout = {
		el: el.firstElementChild,
		elements: { currentView: root },
		once: jest.fn(),
	} as unknown as LegacyLayout;

	const { layout: adapter, dispose } = createNavigatorAdapter( layout );

	return { el, layout: adapter, parent, nested, plain, dispose };
};

describe( 'navigator adapter', () => {
	beforeEach( () => {
		jest.mocked( addIndicationBadges ).mockReturnValue( [] );
	} );

	afterEach( () => {
		document.body.innerHTML = '';
		jest.clearAllMocks();
	} );

	it( 'reads the root model', () => {
		const { layout: adapter } = setup();

		expect( adapter.getRootModel()?.get( 'id' ) ).toBe( 'document' );
	} );

	it( 'creates the header and footer slots once', () => {
		const { layout: adapter, el } = setup();

		const header = adapter.getHeaderActionsElement();

		expect( adapter.getHeaderActionsElement() ).toBe( header );
		expect( header.nextElementSibling?.id ).toBe( 'elementor-navigator__close' );
		expect( adapter.getElementsFooterElement() ).toBe( adapter.getElementsFooterElement() );
		expect( el.querySelectorAll( '#elementor-navigator__header__actions' ) ).toHaveLength( 1 );
	} );

	it( 'hides rows outside the filter and keeps ancestors of a match open', () => {
		const { layout: adapter, parent, nested, plain } = setup();

		adapter.applyStructureFilter( {
			isActive: true,
			matchIds: new Set( [ 'nested' ] ),
			contextIds: new Set( [ 'parent' ] ),
		} );

		expect( plain.el ).toHaveClass( 'elementor-navigator__element--structure-filter-hidden' );
		expect( parent.el ).not.toHaveClass( 'elementor-navigator__element--structure-filter-hidden' );
		expect( nested.el ).not.toHaveClass( 'elementor-navigator__element--structure-filter-hidden' );
		expect( parent.toggleList ).toHaveBeenCalledWith( true );
		expect( document.querySelector( '#elementor-navigator' )?.classList ).toContain(
			'elementor-navigator--structure-filter-active'
		);
		expect( ( document.querySelector( '#elementor-navigator__toggle-all' ) as HTMLButtonElement ).disabled ).toBe(
			true
		);
	} );

	it( 'shows every row again when the filter is cleared', () => {
		const { layout: adapter, plain } = setup();

		adapter.applyStructureFilter( { isActive: true, matchIds: new Set(), contextIds: new Set() } );
		adapter.applyStructureFilter( { isActive: false, matchIds: new Set(), contextIds: new Set() } );

		expect( plain.el ).not.toHaveClass( 'elementor-navigator__element--structure-filter-hidden' );
		expect( ( document.querySelector( '#elementor-navigator__toggle-all' ) as HTMLButtonElement ).disabled ).toBe(
			false
		);
	} );

	it( 'blocks the expand controls while filtering', () => {
		const { layout: adapter, parent } = setup();
		const onClick = jest.fn();
		parent.el.querySelector( '.elementor-navigator__element__list-toggle' )?.addEventListener( 'click', onClick );
		document.querySelector( '#elementor-navigator__elements' )?.append( parent.el );
		adapter.applyStructureFilter( { isActive: true, matchIds: new Set( [ 'parent' ] ), contextIds: new Set() } );

		parent.el.querySelector< HTMLElement >( '.elementor-navigator__element__list-toggle' )?.click();

		expect( onClick ).not.toHaveBeenCalled();
	} );

	it( 'renders badges on rows and keeps them when nothing changed', () => {
		jest.mocked( addIndicationBadges ).mockReturnValue( [
			{ id: 'interactions', icon: 'eicon-flash', label: 'Open', countLabel: '2', onClick: jest.fn() },
		] );
		const { layout: adapter, plain } = setup();

		adapter.refreshElementBadges();
		const badges = plain.el.querySelector( '.elementor-navigator__element__structure-indications' );
		adapter.refreshElementBadges();

		expect( badges?.querySelector( 'button' )?.getAttribute( 'aria-label' ) ).toBe( 'Open' );
		expect( plain.el.querySelector( '.elementor-navigator__element__structure-indications' ) ).toBe( badges );
	} );

	it( 'runs the click handler of a badge without selecting the row', () => {
		const onClick = jest.fn();
		const onRowClick = jest.fn();
		jest.mocked( addIndicationBadges ).mockReturnValue( [
			{ id: 'interactions', icon: 'x', label: 'Open', onClick },
		] );
		const { layout: adapter, plain } = setup();
		plain.el.addEventListener( 'click', onRowClick );

		adapter.refreshElementBadges();
		plain.el.querySelector< HTMLElement >( '.elementor-navigator__element__structure-indication' )?.click();

		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( onRowClick ).not.toHaveBeenCalled();
	} );

	it( 'reports rows that were added, but not its own badges', async () => {
		jest.mocked( addIndicationBadges ).mockReturnValue( [
			{ id: 'interactions', icon: 'x', label: 'Open', onClick: jest.fn() },
		] );
		const { layout: adapter, plain } = setup();
		const host = document.querySelector( '#elementor-navigator__elements' ) as HTMLElement;
		host.append( plain.el );
		const onRows = jest.fn();
		const unsubscribe = adapter.onRowsChange( onRows );

		adapter.refreshElementBadges();
		await Promise.resolve();
		expect( onRows ).not.toHaveBeenCalled();

		host.append( createRow( createModel( { id: 'new' } ) ).el );
		await Promise.resolve();
		expect( onRows ).toHaveBeenCalledTimes( 1 );

		unsubscribe();
	} );
} );
