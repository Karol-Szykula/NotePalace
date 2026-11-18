/**
 * The transport posts wherever the Anki instance points: an explicitly built
 * URL wins, and the named default stays http://127.0.0.1:8765.
 */
import { defaultAnkiConnectUrl } from "src/conf/constants";
import { Anki } from "src/services/anki/anki";
import { AnkiConnectMock } from "../../../mocks/anki-connect";

AnkiConnectMock.install();

beforeEach(() => {
  AnkiConnectMock.reset();
});

test("given an Anki built with a base URL when an action runs then the request opens that URL", async () => {
  // given
  const url = "http://10.0.0.5:9000";
  const anki = new Anki(url);

  // when
  await anki.requestPermission();

  // then
  expect(AnkiConnectMock.urls).toEqual([url]);
});

test("given the default Anki when an action runs then the request opens the named default URL", async () => {
  // given
  const anki = new Anki();

  // when
  await anki.requestPermission();

  // then
  expect(AnkiConnectMock.urls).toEqual(["http://127.0.0.1:8765"]);
  expect(defaultAnkiConnectUrl).toBe("http://127.0.0.1:8765");
});
