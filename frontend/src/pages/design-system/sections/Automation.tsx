import { Group, Specimen } from "@/components/design-system/Specimen";
import RuleAgents from "@/pages/advertising/RuleAgents";

/** Automation Agents: the home screen, up to and including the templates popup. */
export default function Automation() {
  const at = "/advertising/rules/agents";
  return (
    <>
      <Group title="Automation Agents" note="The home screen: describe an automation, or start from a type.">
        <Specimen wide name="Page" at={at}><RuleAgents /></Specimen>
      </Group>
      <Group title="Templates popup" note="Opens from a type's card. Each template opens the filled-in form; the last row starts from scratch.">
        <Specimen name="Bidder" surfaceOnly className="w-[760px]" at={at} open="text=Bidder"><RuleAgents /></Specimen>
        <Specimen name="Keyword Harvesting" surfaceOnly className="w-[760px]" at={at} open="text=Keyword Harvesting"><RuleAgents /></Specimen>
      </Group>
      <Group title="Search and filter on the page bar">
        <Specimen wide name="No automations match" at={at} open={{ type: 'input[type="search"]', value: "zzz" }}>
          <div className="ds-hide-composer"><RuleAgents /></div>
        </Specimen>
      </Group>
    </>
  );
}
