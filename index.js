import { getExtensionSettings, saveExtensionSettings } from "../../../../../script.js";
import { extension_settings } from "../../../../extensions.js";
import { setGlobalExt } from "../../../../variables.js"; // For setting global variables in ST

const extensionName = "story-tailor";
const extensionFolderPath = `scripts/extensions/third-party/${extensionName}`;

// Default settings
const defaultSettings = {
    plotPref: "",
    writingStyle: "",
    artStyle: ""
};

// Settings storage
let settings = {};

/**
 * Update global macro variables so users can use {{getglobalvar::st_plot_pref}} in their prompts.
 */
function updateGlobalVariables() {
    setGlobalExt("st_plot_pref", settings.plotPref || "");
    setGlobalExt("st_writing_style", settings.writingStyle || "");
    setGlobalExt("st_art_style", settings.artStyle || "");
}

/**
 * Save settings from the UI to SillyTavern storage.
 */
function saveSettings() {
    settings.plotPref = document.getElementById("st-plot-pref").value;
    settings.writingStyle = document.getElementById("st-writing-style").value;
    settings.artStyle = document.getElementById("st-art-style").value;
    
    // Merge into extension_settings and save
    extension_settings[extensionName] = settings;
    saveExtensionSettings();
    updateGlobalVariables();

    // Show a small success text
    const statusText = document.getElementById("st-save-status");
    statusText.style.display = "inline";
    setTimeout(() => {
        statusText.style.display = "none";
    }, 2000);
}

/**
 * Handle UI setup and click events.
 */
function setupUI(html) {
    const extContainer = document.getElementById("extensions_settings");
    extContainer.insertAdjacentHTML('beforeend', html);

    // Initial populating of saved values
    const plotInput = document.getElementById("st-plot-pref");
    const writeInput = document.getElementById("st-writing-style");
    const artInput = document.getElementById("st-art-style");

    if(plotInput) plotInput.value = settings.plotPref || "";
    if(writeInput) writeInput.value = settings.writingStyle || "";
    if(artInput) artInput.value = settings.artStyle || "";

    // Add event listener to save button
    const saveBtn = document.getElementById("st-save-btn");
    if (saveBtn) {
        saveBtn.addEventListener("click", saveSettings);
    }
}

/**
 * The Interceptor function explicitly required by our manifest.
 * SillyTavern calls this right before sending prompt to the API.
 * 
 * @param {Array} req.messages - The conversation history/system prompts going to the API
 * @param {Object} req - The full request object
 */
export async function storyTailorGenerateInterceptor(req) {
    console.log("[Story Tailor] Intercepting generation to inject preferences...");
    
    // We only inject if there are actual preferences to inject
    if (!settings.plotPref && !settings.writingStyle) {
        return; 
    }

    let injectionText = "";
    
    // You can customize exactly how this text looks. 
    // Usually, appending it as a strong System note works best for local LLMs or Claude/GPT.
    if (settings.plotPref) {
        injectionText += `\n[Plot Preference/Direction: ${settings.plotPref}]\n`;
    }
    if (settings.writingStyle) {
        injectionText += `\n[Writing Style: ${settings.writingStyle}]\n`;
    }

    // Attempt to find the last system prompt or simply append a new system message at the very end
    // so that the AI's attention is strongly drawn to it right before generating.
    
    if (injectionText.length > 0) {
        req.messages.push({
            role: "system",
            content: `[System Note: The user has requested the following preferences for the current narrative. Please adhere to them strictly in your next response.]${injectionText}`
        });
    }
}

jQuery(async () => {
    // 1. Get settings from ST extension manager
    const savedSettings = getExtensionSettings(extensionName);
    
    // Handle old settings object or merge defaults
    settings = Object.assign({}, defaultSettings, savedSettings);

    // 2. Load the HTML for Settings Panel
    try {
        const fetchHtml = await fetch(`${extensionFolderPath}/index.html`);
        if (fetchHtml.ok) {
            const htmlText = await fetchHtml.text();
            setupUI(htmlText);
            updateGlobalVariables();
        } else {
            console.error(`[Story Tailor] Could not fetch UI html: ${fetchHtml.statusText}`);
        }
    } catch (e) {
        console.error(`[Story Tailor] Error loading UI:`, e);
    }
});
