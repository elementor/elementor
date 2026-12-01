import SettingsFormSave, {
	getSettingsScrollContainer,
	getSettingsScrollPosition,
	getSettingsScrollTarget,
	isNavigationLeavingCurrentScreen,
	isSafeAdminNavigationDestination,
	persistSettingsScrollPosition,
	resolveAdminNavigationUrl,
	serializeSettingsForm,
	setSettingsScrollPosition,
} from 'elementor-admin/settings-form-save';

const NAV_AFTER_SAVE_STORAGE_KEY = 'elementor_admin_settings_nav_after_save';
const NAV_AFTER_SAVE_INTENT_KEY = 'elementor_admin_settings_nav_after_save_intent';
const SCROLL_ELEMENT_ID_STORAGE_KEY = 'elementor_admin_settings_scroll_element_id';
const SCROLL_TARGET_STORAGE_KEY = 'elementor_admin_settings_scroll_target';
const SCROLL_Y_AFTER_SAVE_STORAGE_KEY = 'elementor_admin_settings_scroll_y_after_save';
const TEST_ORIGIN = 'https://example.com';

const mockScrollableWpBodyContent = ( scrollTop ) => {
	const scrollContainer = document.createElement( 'div' );
	scrollContainer.id = 'wpbody-content';
	scrollContainer.scrollTop = scrollTop;
	Object.defineProperty( scrollContainer, 'scrollHeight', { value: 1_200, configurable: true } );
	Object.defineProperty( scrollContainer, 'clientHeight', { value: 400, configurable: true } );
	jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { overflowY: 'auto' } );
	document.body.appendChild( scrollContainer );

	return scrollContainer;
};

describe( 'serializeSettingsForm', () => {
	const createForm = ( html ) => {
		const form = document.createElement( 'form' );
		form.innerHTML = html;

		return form;
	};

	it( 'should ignore disabled and unchecked checkbox fields', () => {
		const form = createForm( `
			<input type="checkbox" name="enabled" value="yes" checked>
			<input type="checkbox" name="skipped" value="yes">
			<input type="checkbox" name="off" value="yes" disabled>
		` );

		const snapshot = serializeSettingsForm( form );

		expect( snapshot ).toContain( 'enabled\u0000yes' );
		expect( snapshot ).not.toContain( 'skipped' );
		expect( snapshot ).not.toContain( 'off' );
	} );

	it( 'should ignore fields marked as excluded from settings save tracking', () => {
		const form = createForm( `
			<input type="text" name="tracked" value="1">
			<input type="text" name="from" value="https://old.test" data-elementor-settings-save-ignore>
		` );

		const snapshot = serializeSettingsForm( form );

		expect( snapshot ).toContain( 'tracked\u00001' );
		expect( snapshot ).not.toContain( 'from' );
	} );

	it( 'should produce the same snapshot when values are unchanged', () => {
		const form = createForm( `
			<input type="text" name="b_field" value="2">
			<input type="text" name="a_field" value="1">
		` );

		const first = serializeSettingsForm( form );
		const second = serializeSettingsForm( form );

		expect( first ).toBe( second );
	} );
} );

describe( 'resolveAdminNavigationUrl', () => {
	it( 'should resolve relative admin.php links against the current admin path', () => {
		const baseHref = 'https://example.com/wp-admin/admin.php?page=elementor-role-manager';
		const resolved = resolveAdminNavigationUrl( 'admin.php?page=elementor-element-manager', baseHref );

		expect( resolved ).toBe(
			'https://example.com/wp-admin/admin.php?page=elementor-element-manager',
		);
	} );
} );

describe( 'isNavigationLeavingCurrentScreen', () => {
	it( 'should allow in-page settings tab hash navigation', () => {
		const current = 'https://example.com/wp-admin/admin.php?page=elementor-settings#tab-general';
		const target = 'https://example.com/wp-admin/admin.php?page=elementor-settings#tab-features';

		expect( isNavigationLeavingCurrentScreen( current, target ) ).toBe( false );
	} );

	it( 'should block navigation to another elementor admin screen', () => {
		const current = 'https://example.com/wp-admin/admin.php?page=elementor-settings';
		const target = 'https://example.com/wp-admin/admin.php?page=elementor-tools';

		expect( isNavigationLeavingCurrentScreen( current, target ) ).toBe( true );
	} );
} );

describe( 'persistSettingsScrollPosition', () => {
	it( 'should append scroll state to the wp http referer field', () => {
		const form = document.createElement( 'form' );
		const referer = document.createElement( 'input' );
		referer.type = 'hidden';
		referer.name = '_wp_http_referer';
		referer.value = '/wp-admin/admin.php?page=elementor';
		form.appendChild( referer );

		Object.defineProperty( window, 'scrollY', {
			configurable: true,
			value: 320,
		} );
		Object.defineProperty( document.documentElement, 'scrollTop', {
			configurable: true,
			value: 320,
		} );

		persistSettingsScrollPosition( form );

		expect( referer.value ).toContain( 'elementor_settings_scroll_y=320' );
		expect( referer.value ).toContain( 'elementor_settings_scroll_target=window' );
	} );
} );

describe( 'getSettingsScrollPosition', () => {
	afterEach( () => {
		document.body.innerHTML = '';
		jest.restoreAllMocks();
	} );

	it( 'should use wpbody-content scrollTop when it is scrollable', () => {
		const scrollContainer = mockScrollableWpBodyContent( 240 );

		expect( getSettingsScrollPosition() ).toBe( 240 );
		expect( getSettingsScrollContainer() ).toBe( scrollContainer );
		expect( getSettingsScrollTarget() ).toBe( 'container' );
	} );

	it( 'should fall back to document scroll when wpbody-content is not scrollable', () => {
		const scrollContainer = document.createElement( 'div' );
		scrollContainer.id = 'wpbody-content';
		Object.defineProperty( scrollContainer, 'scrollHeight', { value: 100, configurable: true } );
		Object.defineProperty( scrollContainer, 'clientHeight', { value: 100, configurable: true } );
		jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { overflowY: 'visible' } );
		Object.defineProperty( document.documentElement, 'scrollTop', {
			configurable: true,
			value: 80,
		} );
		document.body.appendChild( scrollContainer );

		expect( getSettingsScrollPosition() ).toBe( 80 );
		expect( getSettingsScrollTarget() ).toBe( 'window' );
	} );

	it( 'should restore scroll on the stored scroll element id', () => {
		const scrollToMock = jest.fn();
		const scrollContainer = document.createElement( 'div' );
		scrollContainer.id = 'wpbody-content';
		scrollContainer.scrollTo = scrollToMock;
		document.body.appendChild( scrollContainer );

		setSettingsScrollPosition( 512, 'container', 'wpbody-content' );

		expect( scrollContainer.scrollTop ).toBe( 512 );
		expect( scrollToMock ).toHaveBeenCalledWith( {
			left: 0,
			top: 512,
			behavior: 'auto',
		} );
	} );
} );

describe( 'isSafeAdminNavigationDestination', () => {
	it( 'should allow same-origin wp-admin URLs', () => {
		const destination = 'https://example.com/wp-admin/admin.php?page=elementor-tools';

		expect(
			isSafeAdminNavigationDestination( destination, TEST_ORIGIN ),
		).toBe( true );
	} );

	it( 'should allow element manager admin URLs', () => {
		const destination = 'https://example.com/wp-admin/admin.php?page=elementor-element-manager';

		expect(
			isSafeAdminNavigationDestination( destination, TEST_ORIGIN ),
		).toBe( true );
	} );

	it( 'should reject cross-origin URLs', () => {
		const destination = 'https://other.test/wp-admin/admin.php?page=elementor-tools';

		expect(
			isSafeAdminNavigationDestination( destination, TEST_ORIGIN ),
		).toBe( false );
	} );

	it( 'should reject non-wp-admin URLs', () => {
		const destination = 'https://example.com/blog/post';

		expect(
			isSafeAdminNavigationDestination( destination, TEST_ORIGIN ),
		).toBe( false );
	} );
} );

describe( 'SettingsFormSave', () => {
	const createForm = () => {
		const form = document.createElement( 'form' );
		form.innerHTML = `
			<input type="text" name="sample" value="initial">
			<input type="hidden" name="_wp_http_referer" value="/wp-admin/admin.php?page=elementor">
			<input type="submit" id="submit" class="button button-primary" value="Save Changes">
		`;
		document.body.appendChild( form );

		return form;
	};

	afterEach( () => {
		document.body.innerHTML = '';
		sessionStorage.clear();
		delete window.elementorCommon;
	} );

	it( 'should disable submit until a field changes', () => {
		const form = createForm();
		const saveHandler = new SettingsFormSave( form );
		const submit = form.querySelector( '#submit' );
		const field = form.querySelector( '[name="sample"]' );

		field.value = 'updated';
		saveHandler.syncSubmitState();

		expect( submit.disabled ).toBe( false );

		field.value = 'initial';
		saveHandler.syncSubmitState();

		expect( submit.disabled ).toBe( true );
	} );

	it( 'should mark the form dirty when a field changes', () => {
		const form = createForm();
		const saveHandler = new SettingsFormSave( form );

		form.querySelector( '[name="sample"]' ).value = 'updated';
		saveHandler.syncSubmitState();

		expect( form.classList.contains( 'elementor-settings-form-is-dirty' ) ).toBe( true );
	} );

	it( 'should restore scroll position from the redirect url after settings save', () => {
		jest.useFakeTimers();
		const scrollToMock = jest.spyOn( window, 'scrollTo' ).mockImplementation( () => {} );
		const replaceStateMock = jest.spyOn( window.history, 'replaceState' ).mockImplementation( () => {} );
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => {
			callback();
			return 1;
		} );

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor&settings-updated=true&elementor_settings_scroll_y=120&elementor_settings_scroll_target=window',
			search: '?page=elementor&settings-updated=true&elementor_settings_scroll_y=120&elementor_settings_scroll_target=window',
			assign: jest.fn(),
		};

		const form = createForm();
		new SettingsFormSave( form );
		jest.runAllTimers();

		expect( scrollToMock ).toHaveBeenCalled();
		expect( scrollToMock.mock.calls.some( ( call ) => 120 === call[ 0 ].top ) ).toBe( true );
		expect( replaceStateMock ).toHaveBeenCalled();

		scrollToMock.mockRestore();
		replaceStateMock.mockRestore();
		jest.restoreAllMocks();
		jest.useRealTimers();
	} );

	it( 'should allow navigation when the form is submitted', () => {
		const form = createForm();
		const saveHandler = new SettingsFormSave( form );
		const field = form.querySelector( '[name="sample"]' );

		field.value = 'updated';
		saveHandler.syncSubmitState();

		form.dispatchEvent( new Event( 'submit', { bubbles: true, cancelable: true } ) );

		expect( saveHandler.allowNavigation ).toBe( true );
		expect( sessionStorage.getItem( 'elementor_admin_settings_scroll_y_after_save' ) ).not.toBeNull();
	} );

	it( 'should redirect after save when settings-updated and intent are set', () => {
		const assignMock = jest.fn();

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-role-manager&settings-updated=true',
			search: '?page=elementor-role-manager&settings-updated=true',
			assign: assignMock,
		};

		sessionStorage.setItem(
			NAV_AFTER_SAVE_STORAGE_KEY,
			'https://example.com/wp-admin/admin.php?page=elementor-element-manager',
		);
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );

		const form = createForm();
		new SettingsFormSave( form );

		expect( assignMock ).toHaveBeenCalledWith(
			'https://example.com/wp-admin/admin.php?page=elementor-element-manager',
		);
	} );

	it( 'should redirect after save only for safe destinations', () => {
		const assignMock = jest.fn();

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings&settings-updated=true',
			search: '?page=elementor-settings&settings-updated=true',
			assign: assignMock,
		};

		sessionStorage.setItem(
			NAV_AFTER_SAVE_STORAGE_KEY,
			'https://example.com/wp-admin/admin.php?page=elementor-tools',
		);
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );

		const form = createForm();
		new SettingsFormSave( form );

		expect( assignMock ).toHaveBeenCalledWith(
			'https://example.com/wp-admin/admin.php?page=elementor-tools',
		);
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_STORAGE_KEY ) ).toBeNull();
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_INTENT_KEY ) ).toBeNull();
	} );

	it( 'should not redirect without save-and-navigate intent', () => {
		const assignMock = jest.fn();

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings&settings-updated=true',
			search: '?page=elementor-settings&settings-updated=true',
			assign: assignMock,
		};

		sessionStorage.setItem(
			NAV_AFTER_SAVE_STORAGE_KEY,
			'https://example.com/wp-admin/admin.php?page=elementor-tools',
		);

		const form = createForm();
		new SettingsFormSave( form );

		expect( assignMock ).not.toHaveBeenCalled();
	} );

	it( 'should clear unsafe post-save destinations', () => {
		const assignMock = jest.fn();

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings&settings-updated=true',
			search: '?page=elementor-settings&settings-updated=true',
			assign: assignMock,
		};

		sessionStorage.setItem(
			NAV_AFTER_SAVE_STORAGE_KEY,
			'https://evil.test/wp-admin/admin.php?page=elementor-tools',
		);
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );

		const form = createForm();
		new SettingsFormSave( form );

		expect( assignMock ).not.toHaveBeenCalled();
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_STORAGE_KEY ) ).toBeNull();
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_INTENT_KEY ) ).toBeNull();
	} );

	it( 'should clear stale save-and-navigate intent when the save did not complete', () => {
		const assignMock = jest.fn();

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings',
			search: '?page=elementor-settings',
			assign: assignMock,
		};

		sessionStorage.setItem(
			NAV_AFTER_SAVE_STORAGE_KEY,
			'https://example.com/wp-admin/admin.php?page=elementor-tools',
		);
		sessionStorage.setItem( NAV_AFTER_SAVE_INTENT_KEY, '1' );

		const form = createForm();
		new SettingsFormSave( form );

		expect( assignMock ).not.toHaveBeenCalled();
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_STORAGE_KEY ) ).toBeNull();
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_INTENT_KEY ) ).toBeNull();
	} );

	it( 'should block cross-screen navigation when the form is dirty', () => {
		const assignMock = jest.fn();
		const leaveDialogOptions = { current: null };

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings',
			assign: assignMock,
		};

		window.elementorCommon = {
			dialogsManager: {
				createWidget: jest.fn( ( type, options ) => {
					leaveDialogOptions.current = options;

					return { show: jest.fn() };
				} ),
			},
		};

		const form = createForm();
		const saveHandler = new SettingsFormSave( form );
		const field = form.querySelector( '[name="sample"]' );
		const link = document.createElement( 'a' );
		const destination = 'https://example.com/wp-admin/admin.php?page=elementor-tools';

		form.requestSubmit = jest.fn();

		field.value = 'updated';
		saveHandler.syncSubmitState();

		link.href = 'admin.php?page=elementor-tools';
		document.body.appendChild( link );

		const clickEvent = new MouseEvent( 'click', { bubbles: true, cancelable: true } );
		const preventDefaultSpy = jest.spyOn( clickEvent, 'preventDefault' );

		link.dispatchEvent( clickEvent );

		expect( preventDefaultSpy ).toHaveBeenCalled();
		expect( window.elementorCommon.dialogsManager.createWidget ).toHaveBeenCalled();
		expect( leaveDialogOptions.current ).not.toBeNull();
		expect( assignMock ).not.toHaveBeenCalled();

		leaveDialogOptions.current.onConfirm();

		expect( sessionStorage.getItem( NAV_AFTER_SAVE_STORAGE_KEY ) ).toBe( destination );
		expect( sessionStorage.getItem( NAV_AFTER_SAVE_INTENT_KEY ) ).toBe( '1' );
		expect( saveHandler.allowNavigation ).toBe( true );

		saveHandler.allowNavigation = false;
		saveHandler.pendingNavigationUrl = destination;
		assignMock.mockClear();

		leaveDialogOptions.current.onCancel();

		expect( assignMock ).toHaveBeenCalledWith( destination );
		expect( saveHandler.allowNavigation ).toBe( true );
	} );

	it( 'should use native confirm when dialogsManager is unavailable', () => {
		const assignMock = jest.fn();
		const confirmMock = jest
			.spyOn( window, 'confirm' )
			.mockReturnValueOnce( false )
			.mockReturnValueOnce( true );

		delete window.location;
		window.location = {
			origin: TEST_ORIGIN,
			href: 'https://example.com/wp-admin/admin.php?page=elementor-settings',
			assign: assignMock,
		};

		const form = createForm();
		const saveHandler = new SettingsFormSave( form );
		const field = form.querySelector( '[name="sample"]' );
		const destination = 'https://example.com/wp-admin/admin.php?page=elementor-tools';

		field.value = 'updated';
		saveHandler.syncSubmitState();
		saveHandler.pendingNavigationUrl = destination;
		saveHandler.showNativeLeaveDialog( destination );

		expect( confirmMock ).toHaveBeenCalled();
		expect( assignMock ).toHaveBeenCalledWith( destination );
		expect( saveHandler.allowNavigation ).toBe( true );

		confirmMock.mockRestore();
	} );

	it( 'should not submit when save is clicked while the form is clean', () => {
		const form = createForm();
		const saveHandler = new SettingsFormSave( form );
		const submit = form.querySelector( '#submit' );

		submit.click();

		expect( saveHandler.allowNavigation ).toBe( false );
		expect( submit.disabled ).toBe( true );
	} );
} );
