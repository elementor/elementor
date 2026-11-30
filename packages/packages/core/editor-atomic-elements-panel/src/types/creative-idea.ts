export type CreativeIdea = {
	description: string;
	id: string;
	previewUrl: string;
	prompt: string;
	title: string;
};

export type CreativeSection = {
	id: string;
	ideas: CreativeIdea[];
	title: string;
};

export type CreativeCatalog = {
	sections: CreativeSection[];
};