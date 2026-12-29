import {
	FIX_WITH_ANGIE,
	FIX_WITH_INFO,
	FIX_WITH_MANUAL,
	FIX_WITH_SEO,
	FIX_WITH_TOGGLE,
	OUTSIDE_SCAN_STATUS_FAILED,
	OUTSIDE_SCAN_STATUS_OK,
	PRIORITY_RECOMMENDED,
	PRIORITY_REQUIRED,
	STAGE_ACT,
	STAGE_COMMERCE,
	STAGE_IDENTIFY,
	STAGE_REACH,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';
import * as checkCopy from 'elementor/modules/agents/assets/js/admin/scanner/scanner-check-copy';
import { toFailedScanResult, toScanResult } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-report-adapter';

const RETRY_AT = '2026-10-21T10:00:00Z';

const LLMS_TXT_EXISTS_FIX_DETAILS = 'Turn on Elementor Agent Ready > llms.txt.';
const AGENT_INSTRUCTION_MARKDOWN = '## Fix agent usage guidance\n\nAdd concrete suitable tasks and starting URLs.';

const getReport = () => ( {
	score: 80,
	scannedAt: '2026-10-21T09:55:00Z',
	retryAt: '2026-10-21T09:58:00Z',
	layers: {
		discovery: { weight: 20, earned: 4, possible: 5 },
		accessibility: { weight: 30, earned: 30, possible: 40 },
		usability: { weight: 40, earned: 30, possible: 40 },
		payments: { weight: 10, earned: 0, possible: 0 },
	},
	testType: 'wordpress',
	testTypes: [ { id: 'wordpress', readiness: { find: { weight: 0.3 }, read: { weight: 0.4 }, act: { weight: 0.3 } } } ],
	checks: [
		{ id: 'sitemap', label: 'Sitemap exists', layer: 'accessibility', tier: 'required', status: 'pass', earned: 2, possible: 2, scorable: true, description: 'Sitemaps help agents.', message: 'Found sitemap.xml' },
		{
			id: 'llms-txt-exists',
			label: 'llms.txt exists',
			layer: 'accessibility',
			tier: 'required',
			status: 'fail',
			earned: 0,
			possible: 1,
			scorable: true,
			fix: 'Publish llms.txt.',
			fixBy: 'Agent Ready toggle',
			fixDetails: LLMS_TXT_EXISTS_FIX_DETAILS,
		},
		{
			id: 'llms-txt-formatting',
			label: 'llms.txt formatting',
			layer: 'accessibility',
			tier: 'recommended',
			status: 'partial',
			earned: 1,
			possible: 2,
			scorable: true,
			fix: 'Install an SEO plugin.',
			fixBy: 'SEO Plugin',
		},
		{
			id: 'unmapped-toggle',
			label: 'Unmapped toggle',
			layer: 'accessibility',
			tier: 'recommended',
			status: 'fail',
			earned: 0,
			possible: 1,
			scorable: true,
			fix: 'Turn it on.',
			fixBy: 'Agent Ready toggle',
		},
		{
			id: 'public-api',
			label: 'Public API',
			layer: 'usability',
			tier: 'required',
			status: 'fail',
			earned: 0,
			possible: 7,
			scorable: true,
			description: 'Agents need an API.',
			message: 'No API found',
			fix: 'Publish an API.',
			fixBy: 'Manual',
		},
		{
			id: 'agent-ua-markdown',
			label: 'Bot-UA markdown',
			layer: 'accessibility',
			tier: 'emerging',
			status: 'fail',
			earned: 0,
			possible: 0,
			scorable: false,
			fix: 'Serve markdown to bot user agents.',
			fixBy: 'Angie',
			fixDetails: 'PROMPT: "Serve markdown to bot user agents."',
		},
		{
			id: 'agent-instruction',
			label: 'Agent instruction',
			layer: 'accessibility',
			tier: 'recommended',
			status: 'fail',
			earned: 0,
			possible: 1,
			scorable: true,
			fix: 'Add agent usage guidance.',
			fixBy: 'Angie',
			fixDetails: AGENT_INSTRUCTION_MARKDOWN,
		},
		{
			id: 'webmcp-support',
			label: 'WebMCP support',
			layer: 'accessibility',
			tier: 'required',
			status: 'fail',
			earned: 0,
			possible: 2,
			scorable: true,
			fix: 'Turn on Agent browser tools in Agent Ready.',
			fixBy: 'Built In',
		},
		{ id: 'ai-catalog-published', label: 'AI Catalog', layer: 'discovery', tier: 'recommended', status: 'na', earned: 0, possible: 0, scorable: false },
	],
} );

describe( 'toScanResult', () => {
	it( 'sums points per stage in order and leaves out commerce for a non-store without results', () => {
		// Act
		const result = toScanResult( getReport() );

		// Assert
		expect( result.stages ).toEqual( [
			{ id: STAGE_REACH, earned: 0, possible: 0 },
			{ id: STAGE_IDENTIFY, earned: 3, possible: 9 },
			{ id: STAGE_ACT, earned: 0, possible: 7 },
		] );
	} );

	it( 'opens the commerce stage for a Commerce task check, whatever its layer', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'pricing-info', label: 'Pricing info', layer: 'accessibility', task: 'Commerce', status: 'fail', scorable: true, maxScore: 3 },
				{ id: 'guest-checkout', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'pass', scorable: true, maxScore: 1 },
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', task: 'Commerce', status: 'fail', scorable: false, maxScore: 3 },
			],
		};

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.stages ).toContainEqual( { id: STAGE_COMMERCE, earned: 1, possible: 7 } );
		expect( result.checks.map( ( check ) => check.stage ) ).toEqual( [ STAGE_COMMERCE, STAGE_COMMERCE ] );
	} );

	it( 'counts unscorable payments checks with a result in the commerce stage', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'mpp-support', label: 'MPP', layer: 'payments', status: 'fail', scorable: false, maxScore: 2 },
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', status: 'partial', scorable: false, maxScore: 4 },
				{ id: 'x402-support', label: 'x402', layer: 'payments', status: 'error', scorable: false, maxScore: 3 },
				{ id: 'acp-support', label: 'ACP', layer: 'payments', status: 'neutral', scorable: false, maxScore: 3 },
			],
		};

		// Act
		const commerce = toScanResult( report ).stages.find( ( stage ) => STAGE_COMMERCE === stage.id );

		// Assert
		expect( commerce ).toEqual( { id: STAGE_COMMERCE, earned: 2, possible: 6 } );
	} );

	it( 'leaves out the commerce stage when every check is neutral or pending', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', status: 'neutral', scorable: false },
				{ id: 'acp-support', label: 'ACP', layer: 'payments', status: 'pending', scorable: false },
			],
		};

		// Act
		const commerce = toScanResult( report ).stages.find( ( stage ) => STAGE_COMMERCE === stage.id );

		// Assert
		expect( commerce ).toBeUndefined();
	} );

	it( 'leaves out the commerce stage when no check is applicable', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', status: 'na', scorable: false },
				{ id: 'sitemap', label: 'Sitemap', layer: 'accessibility', task: 'Find', status: 'pass', scorable: true },
			],
		};

		// Act
		const commerce = toScanResult( report ).stages.find( ( stage ) => STAGE_COMMERCE === stage.id );

		// Assert
		expect( commerce ).toBeUndefined();
	} );

	it( 'ignores the casing of check statuses in the commerce stage', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', status: 'Neutral', scorable: false, maxScore: 1 },
				{ id: 'acp-support', label: 'ACP', layer: 'payments', status: 'NA', scorable: false, maxScore: 1 },
				{ id: 'mpp-support', label: 'MPP', layer: 'payments', status: 'PASS', scorable: false, maxScore: 1 },
			],
		};

		// Act
		const commerce = toScanResult( report ).stages.find( ( stage ) => STAGE_COMMERCE === stage.id );

		// Assert
		expect( commerce ).toEqual( { id: STAGE_COMMERCE, earned: 1, possible: 1 } );
	} );

	it( 'sums the points of scorable checks per task, regardless of layer', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'robots-txt', label: 'robots.txt', layer: 'discovery', task: 'Find', status: 'pass', scorable: true, earned: 2, possible: 2 },
				{ id: 'sitemap', label: 'Sitemap', layer: 'accessibility', task: 'Find', status: 'fail', scorable: true, earned: 0, possible: 1 },
				{ id: 'bot-detection', label: 'Bots', layer: 'accessibility', task: 'Find', status: 'pass', scorable: false, earned: 1, possible: 1 },
				{ id: 'ai-catalog', label: 'AI Catalog', layer: 'discovery', task: 'Find', status: 'na', scorable: false },
				{ id: 'json-ld', label: 'JSON-LD', layer: 'accessibility', task: 'Read', status: 'partial', scorable: true, earned: 1.5, possible: 4 },
			],
		};

		// Act
		const [ reach, identify ] = toScanResult( report ).stages;

		// Assert
		expect( reach ).toEqual( { id: STAGE_REACH, earned: 2, possible: 3 } );
		expect( identify ).toEqual( { id: STAGE_IDENTIFY, earned: 2, possible: 4 } );
	} );

	it( 'uses the task for each row stage and falls back to the layer without one', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'sitemap', label: 'Sitemap', layer: 'accessibility', task: 'Find', status: 'fail', scorable: true },
				{ id: 'legacy', label: 'Legacy', layer: 'usability', status: 'fail', scorable: true },
			],
		};

		// Act
		const stages = toScanResult( report ).checks.map( ( check ) => check.stage );

		// Assert
		expect( stages ).toEqual( expect.arrayContaining( [ STAGE_REACH, STAGE_ACT ] ) );
	} );

	it( 'maps the task to a stage regardless of its casing', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'a', label: 'A', layer: 'usability', task: 'find', status: 'pass', scorable: true, earned: 1, possible: 1 },
				{ id: 'b', label: 'B', layer: 'usability', task: 'READ', status: 'fail', scorable: true, earned: 0, possible: 1 },
				{ id: 'c', label: 'C', layer: 'discovery', task: 'Act', status: 'pass', scorable: true, earned: 1, possible: 1 },
			],
		};

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.stages ).toEqual( [
			{ id: STAGE_REACH, earned: 1, possible: 1 },
			{ id: STAGE_IDENTIFY, earned: 0, possible: 1 },
			{ id: STAGE_ACT, earned: 1, possible: 1 },
		] );
		expect( result.checks[ 0 ].stage ).toBe( STAGE_IDENTIFY );
	} );

	it( 'splits checks into fixes and passing rows, ordered by score impact', () => {
		// Act
		const result = toScanResult( getReport() );

		// Assert
		expect( result.checks.map( ( check ) => check.id ) ).toEqual( [
			'public-api',
			'webmcp-support',
			'llms-txt-exists',
			'llms-txt-formatting',
			'unmapped-toggle',
			'agent-instruction',
			'agent-ua-markdown',
		] );
		expect( result.passingChecks ).toEqual( [ {
			id: 'sitemap',
			title: 'Sitemap exists',
			technicalName: 'Sitemap exists',
			description: 'Sitemaps help agents.',
			evidence: 'Found sitemap.xml',
			stage: STAGE_IDENTIFY,
			points: 9,
		} ] );
	} );

	it( 'weights check points by the readiness weight of their stage', () => {
		// Act
		const [ publicApi ] = toScanResult( getReport() ).checks;

		// Assert
		expect( publicApi ).toMatchObject( {
			title: 'Public API',
			technicalName: 'Public API',
			points: 30,
			priority: PRIORITY_REQUIRED,
			status: 'fail',
			stage: STAGE_ACT,
			evidence: 'No API found',
			explanation: { whatItMeans: 'Agents need an API.', howToFix: 'Publish an API.' },
			fixPrompt: '',
			fixWith: FIX_WITH_MANUAL,
		} );
	} );

	it( 'uses a mapped user-facing title and keeps the technical name', () => {
		// Arrange
		const MAPPED_TITLE = 'Mapped public API title';
		const spy = jest.spyOn( checkCopy, 'getCheckTitle' ).mockImplementation( ( checkId, label, isPassing ) => (
			'public-api' === checkId && ! isPassing ? MAPPED_TITLE : label
		) );

		// Act
		const [ publicApi ] = toScanResult( getReport() ).checks;

		// Assert
		expect( publicApi ).toMatchObject( {
			title: MAPPED_TITLE,
			technicalName: 'Public API',
		} );

		spy.mockRestore();
	} );

	it( 'classifies fixBy and fixDetails into toggle, Angie, SEO search, or manual', () => {
		// Act
		const checks = toScanResult( getReport() ).checks;
		const byId = ( id ) => checks.find( ( check ) => check.id === id );

		// Assert
		expect( byId( 'agent-ua-markdown' ) ).toMatchObject( {
			fixWith: FIX_WITH_ANGIE,
			fixPrompt: 'Serve markdown to bot user agents.',
			explanation: { howToFix: 'Serve markdown to bot user agents.' },
			tier: 'emerging',
			priority: null,
			status: 'fail',
			resolvedByActivation: false,
			points: 0,
		} );
		expect( byId( 'llms-txt-formatting' ) ).toMatchObject( { status: 'partial' } );
		expect( byId( 'agent-instruction' ) ).toMatchObject( {
			fixWith: FIX_WITH_ANGIE,
			fixPrompt: AGENT_INSTRUCTION_MARKDOWN,
			explanation: { howToFix: AGENT_INSTRUCTION_MARKDOWN },
		} );
		expect( byId( 'llms-txt-exists' ) ).toMatchObject( {
			fixWith: FIX_WITH_TOGGLE,
			fixPrompt: '',
			explanation: { howToFix: LLMS_TXT_EXISTS_FIX_DETAILS },
		} );
		expect( byId( 'llms-txt-formatting' ) ).toMatchObject( { fixWith: FIX_WITH_SEO, priority: PRIORITY_RECOMMENDED } );
		expect( byId( 'public-api' ) ).toMatchObject( { fixWith: FIX_WITH_MANUAL, resolvedByActivation: false } );
		expect( byId( 'unmapped-toggle' ) ).toMatchObject( { fixWith: FIX_WITH_MANUAL } );
		expect( byId( 'webmcp-support' ) ).toMatchObject( {
			fixWith: FIX_WITH_TOGGLE,
			fixPrompt: '',
			explanation: { howToFix: 'Turn on Agent browser tools in Agent Ready.' },
		} );
	} );

	it( 'gives every commerce finding without worker guidance a fix path and never a toggle', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'pricing-info', label: 'Pricing info', layer: 'accessibility', task: 'Commerce', status: 'fail', scorable: true },
				{ id: 'guest-checkout', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'fail', scorable: true },
				{ id: 'ucp-support', label: 'UCP', layer: 'payments', task: 'Commerce', status: 'fail', scorable: false },
				{ id: 'acp-support', label: 'ACP', layer: 'payments', task: 'Commerce', status: 'neutral', scorable: false },
			],
		};

		// Act
		const checks = toScanResult( report ).checks;
		const byId = ( id ) => checks.find( ( check ) => check.id === id );

		// Assert
		expect( byId( 'pricing-info' ) ).toMatchObject( { fixWith: FIX_WITH_ANGIE } );
		expect( byId( 'pricing-info' ).fixPrompt ).toContain( 'JSON-LD' );
		[ 'guest-checkout', 'ucp-support', 'acp-support' ].forEach( ( id ) => {
			expect( byId( id ).fixWith ).toBe( FIX_WITH_MANUAL );
			expect( byId( id ).explanation.howToFix ).not.toBe( '' );
		} );
		checks.forEach( ( check ) => {
			expect( check.fixWith ).not.toBe( FIX_WITH_TOGGLE );
			expect( check.explanation.whatItMeans ).not.toBe( '' );
		} );
	} );

	it( 'keeps worker fix guidance over the client fallback for scored commerce checks', () => {
		// Arrange
		const WORKER_GUIDANCE = 'Worker supplied guidance.';
		const report = {
			...getReport(),
			checks: [
				{ id: 'guest-checkout', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'fail', scorable: true, fix: WORKER_GUIDANCE, fixBy: 'Manual', description: 'Worker description.' },
			],
		};

		// Act
		const [ guestCheckout ] = toScanResult( report ).checks;

		// Assert
		expect( guestCheckout ).toMatchObject( {
			fixWith: FIX_WITH_MANUAL,
			explanation: { whatItMeans: 'Worker description.', howToFix: WORKER_GUIDANCE },
		} );
	} );

	it( 'lists a neutral commerce check as an informational row without changing the stage counts', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'guest-checkout', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'pass', scorable: true, maxScore: 1 },
				{ id: 'ap2-support', label: 'AP2', layer: 'payments', task: 'Commerce', status: 'neutral', scorable: false, fix: 'Do something.', fixBy: 'Manual' },
			],
		};

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.stages ).toContainEqual( { id: STAGE_COMMERCE, earned: 1, possible: 1 } );
		expect( result.checks ).toHaveLength( 1 );
		expect( result.checks[ 0 ] ).toMatchObject( {
			id: 'ap2-support',
			status: 'neutral',
			points: 0,
			stage: STAGE_COMMERCE,
			fixWith: FIX_WITH_INFO,
			fixPrompt: '',
		} );
	} );

	it( 'does not list neutral checks outside the commerce stage', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [ { id: 'sitemap', label: 'Sitemap', layer: 'accessibility', task: 'Find', status: 'neutral', scorable: false } ],
		};

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.checks ).toEqual( [] );
	} );

	it( 'lists an unmapped neutral commerce check as an informational row with the worker guidance', () => {
		// Arrange
		const WORKER_GUIDANCE = 'Worker supplied note.';
		const report = {
			...getReport(),
			checks: [
				{ id: 'future-protocol', label: 'Future protocol', layer: 'payments', task: 'Commerce', status: 'neutral', scorable: false, fix: WORKER_GUIDANCE, fixBy: 'Manual' },
			],
		};

		// Act
		const [ futureProtocol ] = toScanResult( report ).checks;

		// Assert
		expect( futureProtocol ).toMatchObject( {
			fixWith: FIX_WITH_INFO,
			fixPrompt: '',
			explanation: { howToFix: WORKER_GUIDANCE },
		} );
	} );

	it( 'resolves the owner-friendly title and commerce fix for a padded mixed-case check id', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: ' Guest-Checkout ', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'fail', scorable: true },
			],
		};

		// Act
		const [ guestCheckout ] = toScanResult( report ).checks;

		// Assert
		expect( guestCheckout.title ).toBe( 'Guest checkout is turned off' );
		expect( guestCheckout.fixWith ).toBe( FIX_WITH_MANUAL );
	} );

	it( 'treats a mixed-case status the same as its lowercase form', () => {
		// Arrange
		const report = {
			...getReport(),
			checks: [
				{ id: 'ap2-support', label: 'AP2', layer: 'payments', task: 'Commerce', status: 'Neutral', scorable: false },
				{ id: 'guest-checkout', label: 'Guest checkout', layer: 'payments', task: 'Commerce', status: 'FAIL', scorable: true },
			],
		};

		// Act
		const checks = toScanResult( report ).checks;

		// Assert
		expect( checks.map( ( check ) => check.id ).sort() ).toEqual( [ 'ap2-support', 'guest-checkout' ] );
		expect( checks.find( ( check ) => 'ap2-support' === check.id ).fixWith ).toBe( FIX_WITH_INFO );
	} );

	it( 'prefers the retryAt returned by the endpoint over the stored report', () => {
		// Act
		const result = toScanResult( getReport(), RETRY_AT );

		// Assert
		expect( result ).toMatchObject( {
			score: 80,
			ranAt: '2026-10-21T09:55:00Z',
			retryAt: RETRY_AT,
			outsideScan: { status: OUTSIDE_SCAN_STATUS_OK, reason: null },
		} );
	} );

	it( 'keeps valid score history points sorted by scan date', () => {
		// Arrange
		const report = {
			...getReport(),
			scoringHistory: [
				{ date: '2026-10-14T09:00:00Z', score: 70, extra: true },
				{ date: 'not-a-date', score: 50 },
				{ date: '2026-10-07T09:00:00Z', score: '60' },
				{ date: '2026-10-01T09:00:00Z', score: 55 },
			],
		};

		// Act
		const { history } = toScanResult( report );

		// Assert
		expect( history ).toEqual( [
			{ scannedAt: '2026-10-01T09:00:00Z', score: 55 },
			{ scannedAt: '2026-10-14T09:00:00Z', score: 70 },
		] );
	} );

	it( 'returns an empty score history when the report has none', () => {
		// Act
		const { history } = toScanResult( getReport() );

		// Assert
		expect( history ).toEqual( [] );
	} );

	it( 'rounds fractional readiness scores to whole numbers', () => {
		// Act
		const result = toScanResult( { ...getReport(), score: 64.6 } );

		// Assert
		expect( result.score ).toBe( 65 );
	} );
} );

describe( 'toScanResult not applicable commerce checks', () => {
	const getCommerceReport = ( commerceCheck ) => ( {
		...getReport(),
		checks: [ ...getReport().checks, { id: 'acp-support', label: 'ACP', layer: 'payments', task: 'Commerce', scorable: false, ...commerceCheck } ],
	} );

	it( 'lists them as informational rows without changing the other lists or stages', () => {
		// Arrange
		const baseline = toScanResult( getReport() );

		// Act
		const result = toScanResult( getCommerceReport( { status: 'NA', fix: 'Do something.', fixBy: 'Angie' } ) );

		// Assert
		expect( result.notApplicableChecks ).toHaveLength( 1 );
		expect( result.notApplicableChecks[ 0 ] ).toMatchObject( {
			id: 'acp-support',
			title: 'ACP',
			stage: STAGE_COMMERCE,
			points: 0,
			priority: null,
			status: 'neutral',
			evidence: 'This check does not apply to your site.',
			fixWith: FIX_WITH_INFO,
			explanation: { howToFix: '' },
		} );
		expect( result.notApplicableChecks[ 0 ].explanation.whatItMeans ).toContain( 'Agentic Commerce Protocol' );
		expect( result.checks ).toEqual( baseline.checks );
		expect( result.passingChecks ).toEqual( baseline.passingChecks );
		expect( result.stages ).toEqual( baseline.stages );
		expect( result.score ).toBe( baseline.score );
	} );

	it( 'keeps the message of the check as its evidence', () => {
		// Arrange
		const WORKER_MESSAGE = 'Replaced by UCP.';
		const report = getCommerceReport( { status: 'na', message: WORKER_MESSAGE } );

		// Act
		const [ row ] = toScanResult( report ).notApplicableChecks;

		// Assert
		expect( row.evidence ).toBe( WORKER_MESSAGE );
	} );

	it( 'uses the id as the title of a check without a label', () => {
		// Arrange
		const report = getCommerceReport( { status: 'na', label: '' } );

		// Act
		const [ row ] = toScanResult( report ).notApplicableChecks;

		// Assert
		expect( row.title ).toBe( 'acp-support' );
	} );

	it( 'leaves out not applicable checks of other stages', () => {
		// Arrange
		const report = { ...getReport(), checks: [ { id: 'ai-catalog', label: 'AI Catalog', layer: 'discovery', task: 'Find', status: 'na' } ] };

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.notApplicableChecks ).toEqual( [] );
	} );
} );

describe( 'toScanResult new standards', () => {
	const getNewStandardReport = () => {
		const report = getReport();

		return {
			...report,
			checks: [
				...report.checks,
				{ id: 'pap-discovery', label: 'Personal agent file (Poppy)', layer: 'discovery', task: 'Find', status: 'partial', scorable: false, earned: 0, possible: 2, message: 'Partial' },
				{ id: 'pap-auth-config', label: 'PAP auth', layer: 'accessibility', task: 'Read', status: 'pass', scorable: false, earned: 2, possible: 2 },
				{ id: 'pap-interfaces', label: 'PAP interfaces', layer: 'usability', task: 'Act', status: 'fail', scorable: false, earned: 0, possible: 2 },
			],
		};
	};

	it( 'keeps the score and stages identical with and without unscored new standard rows', () => {
		// Arrange
		const baseline = toScanResult( getReport() );

		// Act
		const result = toScanResult( getNewStandardReport() );

		// Assert
		expect( result.score ).toBe( baseline.score );
		expect( result.stages ).toEqual( baseline.stages );
	} );

	it( 'places rows by their state, after all real issues when uncounted', () => {
		// Arrange
		const baseline = toScanResult( getReport() );
		const report = getReport();
		report.checks = [
			{ id: 'pap-discovery', label: 'Discovery', status: 'neutral', message: 'Not set up' },
			{ id: 'pap-cross-protocol', label: 'Cross protocol', status: 'neutral' },
			...report.checks,
			{ id: 'pap-interfaces', label: 'PAP interfaces', status: 'fail' },
			{ id: 'pap-auth-config', label: 'PAP auth', status: 'pass' },
			{ id: 'pap-issuer-binding', label: 'PAP issuer', status: 'na' },
		];

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.checks.map( ( check ) => check.id ) ).toEqual( [
			...baseline.checks.map( ( check ) => check.id ),
			'pap-interfaces',
			'pap-discovery',
			'pap-cross-protocol',
		] );
		expect( result.passingChecks.map( ( check ) => check.id ) ).toEqual( [ ...baseline.passingChecks.map( ( check ) => check.id ), 'pap-auth-config' ] );
		expect( result.notApplicableChecks.map( ( check ) => check.id ) ).toEqual( [ 'pap-issuer-binding' ] );
	} );

	it.each( [
		[ 'pap-discovery', STAGE_REACH ],
		[ 'pap-interfaces', STAGE_IDENTIFY ],
		[ 'pap-cross-protocol', STAGE_IDENTIFY ],
		[ 'pap-issuer-binding', STAGE_ACT ],
		[ 'pap-auth-config', STAGE_ACT ],
		[ 'pap-endpoint-enforcement', STAGE_ACT ],
	] )( 'places %s in its own stage regardless of the task and layer', ( id, stage ) => {
		// Arrange
		const report = { ...getReport(), checks: [ { id, label: id, task: 'Commerce', layer: 'payments', status: 'partial' } ] };

		// Act
		const [ row ] = toScanResult( report ).checks;

		// Assert
		expect( row ).toMatchObject( { stage, points: 0, priority: null, isNewStandard: true } );
	} );

	it( 'returns the new standard rows with their state and no AI prompt', () => {
		// Act
		const result = toScanResult( getNewStandardReport() );

		// Assert
		const rows = [ ...result.checks, ...result.passingChecks ].filter( ( check ) => check.isNewStandard );
		expect( rows.map( ( check ) => [ check.id, check.state ] ) ).toEqual( [
			[ 'pap-discovery', 'partial' ],
			[ 'pap-interfaces', 'partial' ],
			[ 'pap-auth-config', 'pass' ],
		] );
		expect( rows.filter( ( row ) => 'fixPrompt' in row ) ).toEqual( [] );
	} );

	it( 'gives a not applicable row without a message a generic reason', () => {
		// Arrange
		const report = { ...getReport(), checks: [ { id: 'pap-interfaces', label: 'PAP interfaces', status: 'na', message: '' } ] };

		// Act
		const [ row ] = toScanResult( report ).notApplicableChecks;

		// Assert
		expect( row.evidence ).toBe( 'This check does not apply to your site.' );
	} );

	it( 'normalizes the id of a new standard row', () => {
		// Arrange
		const report = { ...getReport(), checks: [ { id: ' PAP-Auth-Config ', label: 'PAP auth', status: 'pass' } ] };

		// Act
		const [ row ] = toScanResult( report ).passingChecks;

		// Assert
		expect( row.id ).toBe( 'pap-auth-config' );
	} );

	it( 'overrides the discovery row copy', () => {
		// Arrange
		const report = { ...getReport(), checks: [ { id: 'pap-discovery', label: 'Raw label', description: 'Raw description', status: 'neutral', message: 'Not set up' } ] };

		// Act
		const [ row ] = toScanResult( report ).checks;

		// Assert
		expect( row.title ).toBe( 'Personal agent file (Poppy)' );
		expect( row.explanation.whatItMeans ).toContain( '/.well-known/poppy.json' );
		expect( row.explanation.howToFix ).toBe( 'Turn on Personal agent access in Agent Ready settings. If you already publish your own poppy.json, we keep it.' );
	} );

	it.each( [ 'pass', 'na' ] )( 'gives a %s new standard row an empty how to fix', ( status ) => {
		// Arrange
		const report = { ...getReport(), checks: [
			{ id: 'pap-discovery', label: 'Discovery', status, message: 'Done', fix: 'Do something.' },
			{ id: 'pap-auth-config', label: 'PAP auth', status, message: 'Done', fix: 'Do something.' },
		] };

		// Act
		const { passingChecks, notApplicableChecks } = toScanResult( report );
		const rows = [ ...passingChecks, ...notApplicableChecks ];

		// Assert
		expect( rows.map( ( row ) => row.explanation.howToFix ) ).toEqual( [ '', '' ] );
	} );

	it( 'returns no not applicable rows for a report without new standards', () => {
		// Act
		const result = toScanResult( getReport() );

		// Assert
		expect( result.notApplicableChecks ).toEqual( [] );
	} );
} );

describe( 'toFailedScanResult', () => {
	it( 'marks the outside scan as failed with the given reason', () => {
		// Act
		const result = toFailedScanResult( 'local' );

		// Assert
		expect( result.score ).toBeNull();
		expect( result.outsideScan ).toEqual( { status: OUTSIDE_SCAN_STATUS_FAILED, reason: 'local' } );
	} );
} );
